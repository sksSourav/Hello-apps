# Hello AI Games

54 short browser games about artificial intelligence. The opponents are small classic programs that run in the browser
(minimax, probability, simple learning), not chatbots. The examples about chatbots are strongly simplified.

Plain HTML and JavaScript, no build step, no account, no tracking. Best scores stay in the browser. The kit, the look and the
test robot are shared with `Hello-Mini-Games/` (`kit.js`, `pages.js`, `app.css`, `pages.css`, `tests/run.js`), so this folder needs
that one next to it. Each game sits in `games/` together with its texts.

Test: `node Hello-Mini-Games/tests/run.js --app=Hello-AI-Games`. A robot plays every game once well and once carelessly. No person has
play-tested them yet.

## The 54 games

### Beat the machine

| Game | What you do |
|---|---|
| **Three that vanish** | Three in a row, but only your last three marks stay. |
| **Four in a row** | The classic, against a machine that looks ahead. |
| **Small reversi** | Trap its discs, and they become yours. |
| **Four on paper** | Get four in a line on an open board. |
| **Hex bridge** | Build a bridge from left to right. The machine builds from top to bottom. |
| **Melting ice** | Every floe you leave sinks. Who gets stuck first? |
| **Dots and boxes** | Close a box, get another turn. Be careful with the third side. |
| **The seed game** | Mancala: sow your seeds and fill your store. |
| **Poisoned chocolate** | Eat a piece and everything right and below. The last piece is poison. |
| **The last match** | Take matches from one row. Whoever takes the last one wins. |
| **The matchbox machine** | It starts stupid, and learns from every defeat. |
| **The mind reader** | Rock, paper, scissors against a machine that learns your habits. |
| **Be random** | Tap left and right without any pattern. The machine tries to guess. |
| **Ship hunter** | Find its ships before it finds yours. |
| **The forgetful machine** | Pairs, against a machine with a bad memory. |
| **Three-card bluff** | The smallest poker there is, against a perfect bluffer. |
| **Greedy dice** | Roll again or stop? Against a machine that knows the odds. |
| **Code race** | Crack the code with fewer guesses than the machine. |
| **Light trails** | Do not crash into a trail. The machine measures the space around it. |
| **Escape the hunter** | Collect the coins. The hunter always knows the shortest way. |

### How machines learn

| Game | What you do |
|---|---|
| **Down in the fog** | Find the lowest valley. You can feel only the ground under your feet. |
| **The right step** | Too small, and it takes for ever. Too big, and you jump over the valley. |
| **Draw the line** | Separate the cats from the dogs with one straight line. |
| **Three flags** | Sort a crowd into three groups that nobody has named. |
| **Ask your neighbours** | A new dot arrives. Which group does it belong to? |
| **The best question** | Find a secret animal. Ask what cuts the list in half. |
| **Hide an animal** | Now the machine asks. Choose the animal that it finds last. |
| **Too clever** | Which curve will still be right tomorrow? |
| **Wire a brain cell** | Set the weights, so that one nerve cell gives the right answers. |
| **Who is to blame?** | The answer is wrong. Which wire changes it the most? |
| **Three slot machines** | Try them out, or stay with the best? That is the question. |
| **Breed a colour** | Only the parents that you choose have children. |
| **Teach the puppy** | It does random tricks. Give a treat at the right moment. |
| **Unfair lessons** | The machine makes strange mistakes. What was wrong with its lessons? |

### Words and chatbots

| Game | What you do |
|---|---|
| **Be the chatbot** | You have read only five sentences. Guess the next word like a machine. |
| **Cut the words** | Glue together the two pieces that stand side by side most often. |
| **Who is “it”?** | One small word, two possible meanings. The machine must find the right one. |
| **Hot or cold** | The same chatbot, with another setting. How wild is it? |
| **Word maths** | King minus man plus woman makes …? |
| **Made up** | The chatbot sounds sure. But is it true? |
| **Human or machine?** | Two sentences. One of them was written by a tiny machine. |
| **Spam hunter** | Teach a mail filter. Which word gives spam away? |

### How machines see

| Game | What you do |
|---|---|
| **As few tiles as possible** | The picture is covered. Which tiles do you need to see? |
| **Out of the noise** | A picture slowly appears out of snow. How early do you see it? |
| **Fool the machine** | Change a few dots, so that the machine reads another number. |
| **What did the filter do?** | A picture goes through one small filter. Which one was it? |
| **Draw for the machine** | Draw what it asks for. It is a strict judge. |
| **Factory eye** | Hundreds of parts, one is a little crooked. Find it. |
| **Prove that you are a robot** | The door opens only for machines. Be exact, be fast. |

### Robots, routes and wishes

| Game | What you do |
|---|---|
| **The literal robot** | It does exactly what you say, not what you mean. |
| **A wish with a catch** | The machine grants your wish, word by word. Find the trap. |
| **Steer the swarm** | Forty simple robots, no leader. Push them into the ring. |
| **Beat the navigator** | Find the cheapest way through the city. The machine knows it already. |
| **The postman’s problem** | Visit all houses on the shortest round trip. |
