/* A small chat engine for SmolLM2 (135M or 360M): tokenizer, model and sampler in one file.
 * The same source runs in a browser tab (WebAssembly) and, as native code, in the apps for phones and computers.
 * The model file is made by pack.py. Weights are 4 bits each, in groups of 32 that share a scale.
 *
 *   slm_init(file, bytes)   use a model file that is already in memory (it must stay there)
 *   slm_start(system, seed) who the AI is; after the instructions, system may hold lines of an example chat, each after a
 *                           \x01: first one of the person, then the reply, and so on
 *   slm_chat(talk)          the conversation so far, oldest first. Every message has a byte in front: \x01 for people, \x02
 *                           for the AI. The last one is the one to answer. If it is too long, the oldest are left out.
 *                           Give all of it every time: what was read before is not read again
 *   slm_next(out)           write the next piece of the reply (UTF-8 bytes, may split a character); returns its length, 0
 *                           while it still reads the conversation, or -1 when the reply is finished
 */
#include <math.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#if defined(__wasm_simd128__)
#include <wasm_simd128.h>
#elif defined(__ARM_NEON)
#include <arm_neon.h>
#endif
#ifdef __EMSCRIPTEN__
#error "build with plain clang, see build.sh"
#endif

typedef struct { float s; uint8_t q[16]; } Block;   /* 32 weights: low nibbles are 0-15, high nibbles 16-31 */
typedef struct { const float *an, *fn; const Block *q, *k, *v, *o, *gate, *up, *down; } Layer;

enum { CTX = 2048, REPLY = 70, MAXTOK = 48, IM_START = 1, IM_END = 2 };

static int V, L, D, H, KV, FF, HD;
static float THETA;
static const Block *emb;
static const float *norm;
static Layer *layer;
static const uint8_t **tok;                         /* tok[i][0] = length, then the bytes */
static uint32_t *mhash; static uint32_t mmask; static const uint32_t *merges;  /* triples: left, right, result */
static int byteTok[256];

static float *kc, *vc, *x, *h, *a, *b, *logits, *rc, *rs, *xs;
static int8_t *xq;
static int pos, made, histN, ending, talking;
static int fed[CTX], want[CTX], wantN, sysN;         /* what the model has read, and what it is to read before it answers */
static uint32_t oldest;                             /* the first message it still remembers */
static int hist[256];
static int fixed[64], fixedN, fixedAt;                /* a reply that is always the same */
static uint64_t rng = 88172645463325252ull;

static uint32_t mix(uint32_t l, uint32_t r) { uint32_t k = l * 0x9E3779B1u ^ (r + 0x7F4A7C15u) * 0x85EBCA6Bu; return k ^ k >> 15; }

static int findMerge(uint32_t l, uint32_t r) {
  for (uint32_t i = mix(l, r) & mmask;; i = (i + 1) & mmask) {
    uint32_t m = mhash[i];
    if (!m) return -1;
    if (merges[3 * (m - 1)] == l && merges[3 * (m - 1) + 1] == r) return (int)m - 1;
  }
}

static void startHelpers(void);
int slm_init(const uint8_t *file, uint32_t bytes) {
  const uint32_t *u = (const uint32_t *)file;
  if (bytes < 64 || u[0] != 0x314D4C53 || u[1] != bytes) return 0;   /* "SLM1", and a complete download */
  V = u[2]; L = u[3]; D = u[4]; H = u[5]; KV = u[6]; FF = u[7]; THETA = ((const float *)file)[8];
  uint32_t nm = u[9];
  HD = D / H;
  startHelpers();
  const uint8_t *p = file + 64;
  tok = malloc(V * sizeof *tok);
  for (int i = 0; i < V; i++) { tok[i] = p; p += 1 + p[0]; }
  for (int i = 0; i < 256; i++) byteTok[i] = -1;
  for (int i = V - 1; i > 16; i--) if (tok[i][0] == 1) byteTok[tok[i][1]] = i;
  p = file + (((p - file) + 3) & ~3u);
  merges = (const uint32_t *)p; p += nm * 12;
  mmask = 1; while (mmask < nm * 2) mmask *= 2;
  mhash = calloc(mmask, 4); mmask--;
  for (uint32_t i = 0; i < nm; i++) {
    uint32_t j = mix(merges[3 * i], merges[3 * i + 1]) & mmask;
    while (mhash[j]) j = (j + 1) & mmask;
    mhash[j] = i + 1;
  }
  int kd = HD * KV, B = D / 32;
#define Q(rows, cols) (const Block *)p; p += (size_t)(rows) * ((cols) / 32) * sizeof(Block)
#define F(n) (const float *)p; p += (size_t)(n) * 4
  emb = Q(V, D); norm = F(D);
  layer = malloc(L * sizeof *layer);
  for (int i = 0; i < L; i++) {
    Layer *l = &layer[i];
    l->an = F(D); l->q = Q(D, D); l->k = Q(kd, D); l->v = Q(kd, D); l->o = Q(D, D);
    l->fn = F(D); l->gate = Q(FF, D); l->up = Q(FF, D); l->down = Q(D, FF);
  }
  (void)B;
  if ((uint32_t)(p - file) != bytes) return 0;
  kc = malloc((size_t)L * CTX * kd * 4); vc = malloc((size_t)L * CTX * kd * 4);
  x = malloc(D * 4); h = malloc(D * 4); a = malloc(FF * 4); b = malloc(FF * 4); logits = malloc(V * 4);
  xq = malloc(FF); xs = malloc(FF / 32 * 4);
  rc = malloc(CTX * HD / 2 * 4); rs = malloc(CTX * HD / 2 * 4);
  if (!kc || !vc || !logits || !rs) return 0;
  for (int t = 0; t < CTX; t++) for (int i = 0; i < HD / 2; i++) {
    float f = (float)t * powf(THETA, -2.0f * i / HD);
    rc[t * HD / 2 + i] = cosf(f); rs[t * HD / 2 + i] = sinf(f);
  }
  return 1;
}

/* ---- numbers ---- */
#if defined(__wasm_relaxed_simd__)
/* The weights stay 0-15 here, which this instruction handles the same on every processor; mul() takes the 8s off again. */
static inline int dot32u(const uint8_t *w, const int8_t *v) {
  v128_t q = wasm_v128_load(w), m = wasm_i8x16_splat(15);
  v128_t s = wasm_i32x4_relaxed_dot_i8x16_i7x16_add(wasm_v128_load(v), wasm_v128_and(q, m), wasm_i32x4_splat(0));
  s = wasm_i32x4_relaxed_dot_i8x16_i7x16_add(wasm_v128_load(v + 16), wasm_u8x16_shr(q, 4), s);
  return wasm_i32x4_extract_lane(s, 0) + wasm_i32x4_extract_lane(s, 1) + wasm_i32x4_extract_lane(s, 2) + wasm_i32x4_extract_lane(s, 3);
}
#endif
static inline int dot32(const uint8_t *w, const int8_t *v) {
#if defined(__wasm_simd128__)
  v128_t q = wasm_v128_load(w), m = wasm_i8x16_splat(15), e = wasm_i8x16_splat(8);
  v128_t lo = wasm_i8x16_sub(wasm_v128_and(q, m), e), hi = wasm_i8x16_sub(wasm_u8x16_shr(q, 4), e);
  v128_t p = wasm_v128_load(v), r = wasm_v128_load(v + 16);
  v128_t s = wasm_i16x8_add(wasm_i16x8_extmul_low_i8x16(lo, p), wasm_i16x8_extmul_high_i8x16(lo, p));
  v128_t t = wasm_i16x8_add(wasm_i16x8_extmul_low_i8x16(hi, r), wasm_i16x8_extmul_high_i8x16(hi, r));
  s = wasm_i32x4_add(wasm_i32x4_extadd_pairwise_i16x8(s), wasm_i32x4_extadd_pairwise_i16x8(t));
  return wasm_i32x4_extract_lane(s, 0) + wasm_i32x4_extract_lane(s, 1) + wasm_i32x4_extract_lane(s, 2) + wasm_i32x4_extract_lane(s, 3);
#elif defined(__ARM_NEON)
  uint8x16_t q = vld1q_u8(w);
  int8x16_t e = vdupq_n_s8(8), lo = vsubq_s8(vreinterpretq_s8_u8(vandq_u8(q, vdupq_n_u8(15))), e), hi = vsubq_s8(vreinterpretq_s8_u8(vshrq_n_u8(q, 4)), e);
  int8x16_t p = vld1q_s8(v), r = vld1q_s8(v + 16);
  int16x8_t s = vmlal_s8(vmull_s8(vget_low_s8(lo), vget_low_s8(p)), vget_high_s8(lo), vget_high_s8(p));
  int16x8_t t = vmlal_s8(vmull_s8(vget_low_s8(hi), vget_low_s8(r)), vget_high_s8(hi), vget_high_s8(r));
  int32x4_t z = vaddq_s32(vpaddlq_s16(s), vpaddlq_s16(t));
  int32x2_t y = vadd_s32(vget_low_s32(z), vget_high_s32(z));
  return vget_lane_s32(vpadd_s32(y, y), 0);
#else
  int s = 0;
  for (int i = 0; i < 16; i++) s += ((w[i] & 15) - 8) * v[i] + ((w[i] >> 4) - 8) * v[i + 16];
  return s;
#endif
}

static void quantize(const float *v, int n) {
  for (int g = 0; g < n / 32; g++, v += 32) {
    float m = 0;
    for (int i = 0; i < 32; i++) { float c = fabsf(v[i]); if (c > m) m = c; }
    float s = m / 127, r = m > 0 ? 127 / m : 0;
    xs[g] = s;
    for (int i = 0; i < 32; i++) { float c = v[i] * r; xq[g * 32 + i] = (int8_t)(int)(c + (c < 0 ? -0.5f : 0.5f)); }
  }
}

/* Rows from..to of out = w * v, where v was given to quantize(). */
static void rowsPlain(const Block *w, int from, int to, int B, float *out) {
#if defined(__wasm_relaxed_simd__)
  static int eights[8192 / 32];
  for (int g = 0; g < B; g++) { int s = 0; for (int i = 0; i < 32; i++) s += xq[g * 32 + i]; eights[g] = 8 * s; }
#endif
  for (int r = from; r < to; r++) {
    const Block *k = w + (size_t)r * B;
    float s = 0;
#if defined(__wasm_relaxed_simd__)
    for (int g = 0; g < B; g++) s += k[g].s * xs[g] * (float)(dot32u(k[g].q, xq + g * 32) - eights[g]);
#else
    for (int g = 0; g < B; g++) s += k[g].s * xs[g] * (float)dot32(k[g].q, xq + g * 32);
#endif
    out[r] = s;
  }
}

#ifndef __wasm__
/* Phones and computers have several processors, and the newer ones a faster instruction for this sum. */
#include <stdatomic.h>
#ifdef _WIN32
#include <windows.h>
#define pthread_mutex_t SRWLOCK
#define pthread_cond_t CONDITION_VARIABLE
#define PTHREAD_MUTEX_INITIALIZER SRWLOCK_INIT
#define PTHREAD_COND_INITIALIZER CONDITION_VARIABLE_INIT
#define pthread_mutex_lock AcquireSRWLockExclusive
#define pthread_mutex_unlock ReleaseSRWLockExclusive
#define pthread_cond_wait(c, m) SleepConditionVariableSRW(c, m, INFINITE, 0)
#define pthread_cond_broadcast WakeAllConditionVariable
#else
#include <pthread.h>
#include <unistd.h>
#endif
#if defined(__APPLE__)
#include <sys/sysctl.h>
#elif defined(__aarch64__) && !defined(_WIN32)
#include <sys/auxv.h>
#endif
#if defined(__x86_64__) || defined(__i386__)
#define RELAX __asm__ volatile("pause")
#else
#define RELAX __asm__ volatile("yield")
#endif
#if defined(__aarch64__)
__attribute__((target("arch=armv8.2-a+dotprod")))
static void rowsDot(const Block *w, int from, int to, int B, float *out) {
  int8x16_t e = vdupq_n_s8(8); uint8x16_t m = vdupq_n_u8(15);
  for (int r = from; r < to; r++) {
    const Block *k = w + (size_t)r * B;
    float32x4_t s = vdupq_n_f32(0);
    for (int g = 0; g < B; g++) {
      uint8x16_t q = vld1q_u8(k[g].q);
      int32x4_t z = vdotq_s32(vdupq_n_s32(0), vsubq_s8(vreinterpretq_s8_u8(vandq_u8(q, m)), e), vld1q_s8(xq + g * 32));
      z = vdotq_s32(z, vsubq_s8(vreinterpretq_s8_u8(vshrq_n_u8(q, 4)), e), vld1q_s8(xq + g * 32 + 16));
      s = vfmaq_n_f32(s, vcvtq_f32_s32(z), k[g].s * xs[g]);
    }
    out[r] = vaddvq_f32(s);
  }
}
#endif
#if defined(__x86_64__)
#include <cpuid.h>
#include <immintrin.h>
/* The weights stay 0-15 here, because the sum wants one side without a sign; what the 8s add is taken off again. */
__attribute__((target("avx2,fma")))
static void rowsAvx(const Block *w, int from, int to, int B, float *out) {
  __m256i m = _mm256_set1_epi8(15), one = _mm256_set1_epi16(1), eights[256];
  for (int g = 0; g < B; g++) eights[g] = _mm256_madd_epi16(_mm256_maddubs_epi16(_mm256_set1_epi8(8), _mm256_loadu_si256((const __m256i *)(xq + g * 32))), one);
  for (int r = from; r < to; r++) {
    const Block *k = w + (size_t)r * B;
    __m256 s = _mm256_setzero_ps();
    for (int g = 0; g < B; g++) {
      __m128i q = _mm_loadu_si128((const __m128i *)k[g].q);
      __m256i u = _mm256_and_si256(_mm256_inserti128_si256(_mm256_castsi128_si256(q), _mm_srli_epi16(q, 4), 1), m);
      __m256i z = _mm256_madd_epi16(_mm256_maddubs_epi16(u, _mm256_loadu_si256((const __m256i *)(xq + g * 32))), one);
      s = _mm256_fmadd_ps(_mm256_cvtepi32_ps(_mm256_sub_epi32(z, eights[g])), _mm256_set1_ps(k[g].s * xs[g]), s);
    }
    __m128 t = _mm_add_ps(_mm256_castps256_ps128(s), _mm256_extractf128_ps(s, 1));
    t = _mm_add_ps(t, _mm_movehl_ps(t, t));
    out[r] = _mm_cvtss_f32(_mm_add_ss(t, _mm_shuffle_ps(t, t, 1)));
  }
}
static int hasAvx(void) {
  unsigned a1, b1, c1, d1, lo, hi;
  if (!__get_cpuid(1, &a1, &b1, &c1, &d1) || (c1 & (1u << 12 | 1u << 27)) != (1u << 12 | 1u << 27)) return 0;   /* FMA, OSXSAVE */
  __asm__ volatile("xgetbv" : "=a"(lo), "=d"(hi) : "c"(0));
  if ((lo & 6) != 6) return 0;                            /* the system must keep the wide registers */
  return __get_cpuid_count(7, 0, &a1, &b1, &c1, &d1) && b1 & 1u << 5;
}
#endif
enum { HELPERS = 3, CHUNK = 32 };
static int helpers;                                 /* how many there are */
static void (*rows_)(const Block *, int, int, int, float *) = rowsPlain;
static struct { const Block *w; int rows, B; float *out; } job;
static atomic_int nextRow, busy, round_;
static pthread_mutex_t lock = PTHREAD_MUTEX_INITIALIZER;
static pthread_cond_t go = PTHREAD_COND_INITIALIZER;
static void share(void) {
  for (int r; (r = atomic_fetch_add(&nextRow, CHUNK)) < job.rows;) rows_(job.w, r, r + CHUNK < job.rows ? r + CHUNK : job.rows, job.B, job.out);
}
#ifdef _WIN32
static DWORD WINAPI helper(void *none) {
#else
static void *helper(void *none) {
#endif
  (void)none;
  for (int seen = 0;;) {
    for (int i = 0; i < 3000 && atomic_load(&round_) == seen; i++) RELAX;   /* the next sum mostly follows at once */
    if (atomic_load(&round_) == seen) {
      pthread_mutex_lock(&lock);
      while (atomic_load(&round_) == seen) pthread_cond_wait(&go, &lock);
      pthread_mutex_unlock(&lock);
    }
    seen++;
    share();
    atomic_fetch_sub(&busy, 1);
  }
  return 0;
}
static void startHelpers(void) {
  static int started;
  if (started) return;
  started = 1;
#if defined(__aarch64__) && defined(__APPLE__)
  int yes = 0; size_t size = sizeof yes;
  if (!sysctlbyname("hw.optional.arm.FEAT_DotProd", &yes, &size, 0, 0) && yes) rows_ = rowsDot;
#elif defined(__aarch64__) && !defined(_WIN32)
  if (getauxval(AT_HWCAP) & (1 << 20)) rows_ = rowsDot;   /* HWCAP_ASIMDDP */
#elif defined(__x86_64__)
  if (hasAvx()) rows_ = rowsAvx;
#endif
#ifdef _WIN32
  SYSTEM_INFO about; GetSystemInfo(&about);
  int want = (int)about.dwNumberOfProcessors - 1;
#else
  int want = (int)sysconf(_SC_NPROCESSORS_ONLN) - 1;
#endif
  if (want > HELPERS) want = HELPERS;
  for (int i = 0; i < want; i++) {                        /* without threads to spare it works alone */
#ifdef _WIN32
    HANDLE t = CreateThread(0, 0, helper, 0, 0, 0);
    if (t) { helpers++; CloseHandle(t); }
#else
    pthread_t t;
    if (!pthread_create(&t, 0, helper, 0)) { helpers++; pthread_detach(t); }
#endif
  }
}
static void mul(const Block *w, int rows, int cols, float *out) {
  int B = cols / 32;
  if (!helpers) { rows_(w, 0, rows, B, out); return; }
  job.w = w; job.rows = rows; job.B = B; job.out = out;
  atomic_store(&busy, helpers); atomic_store(&nextRow, 0);
  pthread_mutex_lock(&lock); atomic_fetch_add(&round_, 1); pthread_cond_broadcast(&go); pthread_mutex_unlock(&lock);
  share();
  while (atomic_load(&busy)) RELAX;
}
#else
static void mul(const Block *w, int rows, int cols, float *out) { rowsPlain(w, 0, rows, cols / 32, out); }
static void startHelpers(void) {}
#endif

static void rms(const float *in, const float *w, float *out) {
  float s = 0;
  for (int i = 0; i < D; i++) s += in[i] * in[i];
  s = 1 / sqrtf(s / D + 1e-5f);
  for (int i = 0; i < D; i++) out[i] = in[i] * s * w[i];
}

static void turn(float *v, int heads) {
  int n = HD / 2; const float *c = rc + pos * n, *s = rs + pos * n;
  for (int k = 0; k < heads; k++, v += HD) for (int i = 0; i < n; i++) {
    float p = v[i], q = v[i + n];
    v[i] = p * c[i] - q * s[i]; v[i + n] = q * c[i] + p * s[i];
  }
}

static float dotf(const float *p, const float *q, int n) {
  float s[8] = {0};
  for (int i = 0; i < n; i += 8) for (int j = 0; j < 8; j++) s[j] += p[i + j] * q[i + j];
  return s[0] + s[1] + s[2] + s[3] + s[4] + s[5] + s[6] + s[7];
}

static void feed(int t, int wantLogits) {
  int kd = HD * KV;
  fed[pos] = t;
  static float score[CTX];
  const Block *e = emb + (size_t)t * (D / 32);
  for (int g = 0; g < D / 32; g++) for (int i = 0; i < 16; i++) {
    x[g * 32 + i] = ((e[g].q[i] & 15) - 8) * e[g].s; x[g * 32 + 16 + i] = ((e[g].q[i] >> 4) - 8) * e[g].s;
  }
  for (int n = 0; n < L; n++) {
    const Layer *l = &layer[n];
    float *K = kc + (size_t)n * CTX * kd, *W = vc + (size_t)n * CTX * kd;
    rms(x, l->an, h); quantize(h, D);
    mul(l->q, D, D, a); mul(l->k, kd, D, K + pos * kd); mul(l->v, kd, D, W + pos * kd);
    turn(a, H); turn(K + pos * kd, KV);
    memset(h, 0, D * 4);
    for (int j = 0; j < H; j++) {
      int o = j / (H / KV) * HD; float top = -1e30f, sum = 0, f = 1 / sqrtf((float)HD);
      for (int i = 0; i <= pos; i++) { score[i] = dotf(a + j * HD, K + i * kd + o, HD) * f; if (score[i] > top) top = score[i]; }
      for (int i = 0; i <= pos; i++) sum += score[i] = expf(score[i] - top);
      for (int i = 0; i <= pos; i++) { float w = score[i] / sum; const float *v = W + i * kd + o; if (w > 1e-7f) for (int d = 0; d < HD; d++) h[j * HD + d] += w * v[d]; }
    }
    quantize(h, D); mul(l->o, D, D, a);
    for (int i = 0; i < D; i++) x[i] += a[i];
    rms(x, l->fn, h); quantize(h, D);
    mul(l->gate, FF, D, a); mul(l->up, FF, D, b);
    for (int i = 0; i < FF; i++) a[i] = a[i] / (1 + expf(-a[i])) * b[i];
    quantize(a, FF); mul(l->down, D, FF, h);
    for (int i = 0; i < D; i++) x[i] += h[i];
  }
  pos++;
  if (wantLogits) { rms(x, norm, h); quantize(h, D); mul(emb, V, D, logits); }
}

/* ---- text ---- */
static int isLetter(uint8_t c) { return c >= 128 || (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z'); }
static int isDigit(uint8_t c) { return c >= '0' && c <= '9'; }
static int isSpace(uint8_t c) { return c == ' ' || (c >= 9 && c <= 13); }

static int bpe(const uint8_t *s, int n, int *out) {
  int c = 0;
  for (int i = 0; i < n; i++) if (byteTok[s[i]] >= 0) out[c++] = byteTok[s[i]];
  for (;;) {
    int best = -1, at = 0;
    for (int i = 0; i + 1 < c; i++) { int m = findMerge(out[i], out[i + 1]); if (m >= 0 && (best < 0 || m < best)) { best = m; at = i; } }
    if (best < 0) return c;
    out[at] = merges[3 * best + 2];
    memmove(out + at + 1, out + at + 2, (c - at - 2) * sizeof *out); c--;
  }
}

/* Splits like the original: contractions, " word", single digits, " punctuation", and runs of white space. */
int slm_tokens(const char *text, int *out, int max) {
  const uint8_t *s = (const uint8_t *)text; int n = (int)strlen(text), c = 0, i = 0, tmp[MAXTOK * 4];
  while (i < n && c < max) {
    int j = i;
    if (s[i] == '\'') {
      static const char *const ends[] = {"s", "t", "re", "ve", "m", "ll", "d"};
      for (int k = 0; k < 7 && j == i; k++) { int l = (int)strlen(ends[k]); if (!strncmp(text + i + 1, ends[k], l)) j = i + 1 + l; }
    }
    if (j == i) {
      int p = i + (s[i] == ' ' && i + 1 < n && !isSpace(s[i + 1]) && !isDigit(s[i + 1]));   /* digits stand alone, without the space */
      if (isDigit(s[p])) j = p + 1;
      else if (isLetter(s[p])) { j = p; while (j < n && isLetter(s[j])) j++; }
      else if (!isSpace(s[p])) { j = p; while (j < n && !isSpace(s[j]) && !isLetter(s[j]) && !isDigit(s[j])) j++; }
      else { j = i; while (j < n && isSpace(s[j])) j++; if (j < n && j - i > 1 && !isDigit(s[j])) j--; }
    }
    if (j - i > MAXTOK * 4) j = i + MAXTOK * 4;
    int m = bpe(s + i, j - i, tmp);
    for (int k = 0; k < m && c < max; k++) out[c++] = tmp[k];
    i = j;
  }
  return c;
}

/* One message as the model wants it, without text only its beginning. Returns the number of tokens. */
static int message(const char *role, const char *text, int *out, int max) {
  int n = 0;
  out[n++] = IM_START;
  n += slm_tokens(role, out + n, 16); n += slm_tokens("\n", out + n, 4);
  if (!text) return n;
  n += slm_tokens(text, out + n, max - n - 8);
  out[n++] = IM_END;
  return n + slm_tokens("\n", out + n, 4);
}

void slm_start(const char *system, uint32_t seed) {
  char *all = malloc(strlen(system) + 1), *s = all; const char *role = "system";
  strcpy(all, system);
  rng ^= (uint64_t)seed * 0x9E3779B97F4A7C15ull; if (!rng) rng = 1;
  pos = sysN = histN = talking = 0; oldest = 0;
  for (int i = 0; s; i++) {                          /* the instructions and the example chat */
    char *e = strchr(s, 1);
    if (e) *e = 0;
    sysN += message(role, s, want + sysN, CTX / 2 - sysN);
    s = e ? e + 1 : 0; role = i % 2 ? "assistant" : "user";
  }
  free(all);
  for (wantN = sysN; pos < wantN;) feed(want[pos], 0);
}

/* Whoever asks if this is a person always gets a straight answer; a model this small would sometimes say yes. */
static int has(const char *s, const char *const *w) {
  for (; *w; w++) for (const char *p = s; *p; p++) if (!strncmp(p, *w, strlen(*w))) return 1;
  return 0;
}
static int asksWhat(const char *text) {
  static const char *const you[] = {" are you", " r u ", " you are", " you re ", " ur a", " ben je", " bent u", " ben jij", " je bent", 0};
  static const char *const what[] = {" ai ", " a i ", " bot ", " chatbot ", " robot ", " human ", " real ", " person ", " machine ", " computer ", " program ", " mens ", " echt ", " persoon ", 0};
  static const char *const direct[] = {" what are you ", " who are you ", " wie ben je ", " wat ben je ", " wie ben jij ", " is this a bot ", " is this an ai ", " is this ai ", 0};
  char s[260]; int n = 0; s[n++] = ' ';
  for (; *text && n < 257; text++) {
    char c = *text; if (c >= 'A' && c <= 'Z') c += 32;
    if (isLetter((uint8_t)c) || isDigit((uint8_t)c)) s[n++] = c; else if (s[n - 1] != ' ') s[n++] = ' ';
  }
  if (s[n - 1] != ' ') s[n++] = ' ';
  s[n] = 0;
  for (int i = 0; direct[i]; i++) { int l = (int)strlen(direct[i]); if (n >= l && !strncmp(s + n - l, direct[i], l)) return 1; }
  return has(s, you) && has(s, what);
}

/* Tells the messages apart: by the next one too, because people often say the same thing twice. */
static uint32_t nameOf(char **say, int i, int n) {
  uint32_t h = 2166136261u;
  for (int k = i; k < n && k < i + 2; k++) for (const char *s = say[k]; *s; s++) h = (h ^ (uint8_t)*s) * 16777619u;
  return h | 1;
}

void slm_chat(const char *talk) {
  enum { MOST = CTX / 2, TURNS = 512 };             /* tokens of one message (the rest of a longer one it doesn't see), and messages */
  static char *all, *say[TURNS], who[TURNS]; static size_t held; static int t[MOST + 32];
  int room = CTX - sysN - REPLY - 24, n = 0, size = 0, from, half;
  size_t need = strlen(talk) + 1;
  talking = 0;
  if (need > held) {                               /* kept for the next time: the web edition can't give memory back */
    free(all); all = malloc(need * 2); held = all ? need * 2 : 0;
    if (!all) return;
  }
  strcpy(all, talk);
  char *p = all + need - 1;
  while (p > all && n < TURNS) if (*--p == 1 || *p == 2) n++;
  if (!n) return;
  for (int i = 0; i < n; p++) if (*p == 1 || *p == 2) { who[i] = *p; *p = 0; say[i++] = p + 1; }
  /* From the newest back, as many as there is room for. */
  for (from = half = n; from > 0; from--) {
    int c = message(who[from - 1] == 2 ? "assistant" : "user", say[from - 1], t, MOST);
    if (from < n && size + c > room) break;
    size += c;
    if (from == n || size <= room / 2) half = from - 1;
  }
  /* When it is full, half of it goes at once: with every message that falls out at the start, all of it has to be read again. */
  if (from > 0) {
    int i = from;
    while (i < n && nameOf(say, i, n) != oldest) i++;
    from = i < n ? i : half;
  }
  oldest = nameOf(say, from, n);
  wantN = sysN;
  for (int i = from; i < n; i++) wantN += message(who[i] == 2 ? "assistant" : "user", say[i], want + wantN, MOST);
  wantN += message("assistant", 0, want + wantN, 0);
  int same = 0;
  while (same < pos && same < wantN - 1 && fed[same] == want[same]) same++;
  pos = same;                                       /* it goes on reading from there */
  fixedAt = 0; fixedN = asksWhat(say[n - 1]) ? slm_tokens("I'm an AI, a small one that runs on a device in this chat.", fixed, 64) : 0;
  made = ending = 0; talking = 1;
}

#ifndef HEAT
#define HEAT 0.6f                                   /* more is livelier, less sticks better to what was said */
#endif
static float unit(void) { rng ^= rng << 13; rng ^= rng >> 7; rng ^= rng << 17; return (float)(rng >> 40) / 16777216.0f; }

static int choose(void) {
  enum { K = 40 };
  int id[K], n = 0; float val[K];
  for (int i = histN > 64 ? histN - 64 : 0; i < histN; i++) {       /* words it just used are less likely */
    int t = hist[i & 255], seen = 0;
    for (int j = histN > 64 ? histN - 64 : 0; j < i; j++) if (hist[j & 255] == t) seen = 1;
    if (!seen) logits[t] = logits[t] > 0 ? logits[t] / 1.15f : logits[t] * 1.15f;
  }
  logits[IM_START] = -1e30f;
  if (made > 20) for (int i = 17; i < V && i < 128; i++)            /* and steer a long one towards a full stop */
    if (tok[i][0] == 1 && strchr(".!?", tok[i][1])) logits[i] += (made - 20) * 0.5f;
  for (int i = 0; i < V; i++) if (n < K || logits[i] > val[n - 1]) {
    int j = n < K ? n++ : K - 1;
    while (j && val[j - 1] < logits[i]) { val[j] = val[j - 1]; id[j] = id[j - 1]; j--; }
    val[j] = logits[i]; id[j] = i;
  }
  float sum = 0, p[K], cut = 0; int m = 0;
  for (int i = 0; i < n; i++) sum += p[i] = expf((val[i] - val[0]) / HEAT);
  while (m < n && cut < 0.9f * sum) cut += p[m++];
  float r = unit() * cut;
  for (int i = 0; i < m; i++) if ((r -= p[i]) <= 0) return id[i];
  return id[0];
}

int slm_next(uint8_t *out) {
  if (!talking || made >= REPLY || pos >= CTX - 8) return -1;
  if (pos < wantN) {                                /* a few at a time, so that the caller can stop it */
    for (int i = 0; i < 8 && pos < wantN; i++) feed(want[pos], pos == wantN - 1);
    return 0;
  }
  int t = fixedAt < fixedN ? fixed[fixedAt++] : ending || fixedN ? IM_END : choose();
  if (t <= 16) { talking = 0; return -1; }
  made++;
  if (made > 10 && tok[t][0] == 1 && strchr(made > 24 ? ".!?" : ".!", tok[t][1])) ending = 1;   /* chat replies stay short: stop after a full sentence */
  hist[histN++ & 255] = t;
  memcpy(out, tok[t] + 1, tok[t][0]);
  int len = tok[t][0];
  feed(t, 1);
  return len;
}
