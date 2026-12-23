/* The few C library functions slm.c needs, for WebAssembly without a runtime. */
#include <stdint.h>
#include <math.h>
#include <stdlib.h>
#include <string.h>
extern unsigned char __heap_base;
static size_t top;
/* Memory is only ever handed out: the engine asks for all of it once, at the start. */
void *malloc(size_t n) {
  if (!top) top = (size_t)&__heap_base;
  size_t at = (top + 15) & ~(size_t)15, need = (at + n + 65535) >> 16, have = __builtin_wasm_memory_size(0);
  if (need > have && __builtin_wasm_memory_grow(0, need - have) == (size_t)-1) return 0;
  top = at + n;
  return (void *)at;
}
void *calloc(size_t a, size_t b) { void *p = malloc(a * b); if (p) memset(p, 0, a * b); return p; }
void free(void *p) { (void)p; }
void *memcpy(void *d, const void *s, size_t n) { return __builtin_memcpy(d, s, n); }
void *memmove(void *d, const void *s, size_t n) { return __builtin_memmove(d, s, n); }
void *memset(void *d, int c, size_t n) { return __builtin_memset(d, c, n); }
size_t strlen(const char *s) { size_t n = 0; while (s[n]) n++; return n; }
int strncmp(const char *a, const char *b, size_t n) { for (; n; n--, a++, b++) if (*a != *b || !*a) return (unsigned char)*a - (unsigned char)*b; return 0; }
char *strcpy(char *d, const char *s) { memcpy(d, s, strlen(s) + 1); return d; }
char *strchr(const char *s, int c) { for (;; s++) { if (*s == (char)c) return (char *)s; if (!*s) return 0; } }
float expf(float v) {                                  /* 2^n times a polynomial; accurate to about 1 part in 10 million */
  if (v < -87) return 0;
  if (v > 88) v = 88;
  float n = __builtin_floorf(v * 1.44269504f + 0.5f), r = v - n * 0.693359375f + n * 2.12194440e-4f;
  float p = 1 + r * (1 + r * (0.5f + r * (0.166666667f + r * (0.0416666667f + r * (0.00833333f + r * 0.00138889f)))));
  union { int32_t i; float f; } u = {((int32_t)n + 127) << 23};
  return p * u.f;
}
__attribute__((import_module("m"), import_name("cos"))) double jscos(double);
__attribute__((import_module("m"), import_name("sin"))) double jssin(double);
__attribute__((import_module("m"), import_name("pow"))) double jspow(double, double);
float cosf(float v) { return (float)jscos(v); }
float sinf(float v) { return (float)jssin(v); }
float powf(float a, float b) { return (float)jspow(a, b); }
