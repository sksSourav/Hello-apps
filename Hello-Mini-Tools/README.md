# Hello Mini Tools

100 small tools for problems that are just arriving: AI assistants that spend money, cloned voices, digital IDs, heat,
outages, shared chargers. Plain HTML and JavaScript, no build step, no account, no tracking. What someone types stays in
their browser. The one exception is the “Search for it” button in Claim splitter, which opens a web search with that sentence.

Open `index.html` through any web server, for example `python3 -m http.server` in this folder.

## How sure is "does not exist yet"?

Not certain, for any of them. Each idea got one web search on 24 December 2026, which can miss apps, other languages and
anything new. About 135 ideas were searched, and those with a good existing tool were dropped (list at the end).
"Closest found" names what came nearest. A dash means that the search showed advice at most, but no ready-made tool.

## The 100 tools

### AI & agents

| # | Tool | What it does | Why it is needed | Closest found |
|---|---|---|---|---|
| 1 | [Agent permission slip](tools/agent-permission-slip.js) | Write clear limits for an AI assistant before it shops or acts for you. | AI assistants are starting to buy, book and send things on their own. Most people let them loose without saying what is off limits. | policy generators for companies, such as SatGate, and the AI Privilege Guardian project for developers |
| 2 | [Agent log check](tools/agent-log-check.js) | Paste what your AI assistant did and see which actions broke your limits. | A log of 40 actions looks fine until you notice the free trial in line 23. | – |
| 3 | [Agent goodbye](tools/agent-goodbye.js) | Fire an AI assistant properly, and test that it is really gone. | Some assistants have kept reading mail after people withdrew access. A button is not proof. | – |
| 4 | [My AI bought this](tools/agent-dispute-letter.js) | A letter to the shop when an assistant bought something you did not want. | Refund forms ask “did you buy this?”. There is no box for “my assistant did”. | – |
| 5 | [Claim splitter](tools/claim-splitter.js) | Cut an AI answer into single claims and tick off the riskiest first. | One wrong number hides well between five true sentences. | research tools such as Claimify and Facts&Evidence |
| 6 | [Think first](tools/think-first.js) | Write down your own answer before you ask an AI, then compare over time. | If you always ask first, you never find out what you already knew. | a calibration log template on Taskade |
| 7 | [AI memory check](tools/ai-memory-check.js) | Paste what an AI remembers about you and see what to delete. | Assistants now keep long memories. Few people have ever read theirs. | articles and prompts, but no checker |
| 8 | [Delegate or do](tools/delegate-or-do.js) | Sort your tasks into those an AI may do, may draft, or should leave alone. | “Can it do this?” is the wrong question. “What if it does it badly, and I do not notice?” is better. | articles with decision tables |
| 9 | [Notetaker consent](tools/notetaker-consent.js) | Ask everyone before an AI notetaker listens, and keep their answers. | Meeting robots join clubs, school evenings and family talks where nobody agreed to them. | ready-made sentences in articles, and the built-in notices of meeting apps |
| 10 | [People or bots](tools/people-or-bots.js) | Count minutes with people and minutes with chatbots, side by side. | Talking to a chatbot is easy. Without a count, you do not see what it replaces. | browser add-ons that count time in ChatGPT, but not time with people |
| 11 | [Reach a human](tools/reach-a-human.js) | Clock how long a company’s robot keeps you from a person, and turn it into a complaint. | “Your chatbot is annoying” gets ignored. Times and counts are harder to ignore. | – |
| 12 | [Summary check](tools/summary-check.js) | Find numbers, names and “nots” that an AI summary added or lost. | A summary can read well and still say the opposite of the original. | checkers that ask another AI model |
| 13 | [Translation round trip](tools/round-trip-check.js) | Translate there and back, and see which number or “not” changed on the way. | You cannot check a language you do not speak. You can check what comes back. | back-translation services such as lingo.dev, made for developers |
| 14 | [Quote check](tools/quote-check.js) | Paste a quote and its source, and see every word that was changed. | AI tools happily invent quotes that are almost right. | Westlaw QuoteRight, for lawyers |

### Trust & safety

| # | Tool | What it does | Why it is needed | Closest found |
|---|---|---|---|---|
| 15 | [Live call challenge](tools/live-call-challenge.js) | Odd little tasks to test whether the face on a video call is real. | Live face swaps still struggle with fingers, glasses and quick turns. | articles with a few tips |
| 16 | [Ten-minute scam pause](tools/scam-pause.js) | A timer and a checklist for the moment someone on the phone wants money. | Scams work by speed. Ten minutes breaks most of them. | – |
| 17 | [Breach combo](tools/breach-combo.js) | Tick what was leaked and see what thieves can do with the combination. | Your birthday alone is harmless. With your phone number it can be enough to steal your line. | the Surfshark data vulnerability thermometer |
| 18 | [Lost phone drill](tools/lost-phone-drill.js) | List your ways to log in and see which bad day locks you out of what. | With passkeys and code apps, one lost phone can close every door at once. | – |
| 19 | [Share less ID](tools/share-less-id.js) | See which details are more than usual for a check, and what to say. | Digital ID wallets make it easy to ask for everything. You can offer less. | – |
| 20 | [Does this app need that?](tools/permission-match.js) | Pick a kind of app and see which permissions make no sense for it. | A torch does not need your contacts, but the question pops up when you are in a hurry. | – |
| 21 | [Voice exposure](tools/voice-exposure.js) | How easy is it to copy your voice, and what would close the biggest hole? | A few seconds of sound can be enough for a voice clone. | articles with general advice |
| 22 | [Same account as last time?](tools/payee-fingerprint.js) | Notice when an invoice suddenly has a different bank account. | In invoice fraud everything looks the same except the account number. | vendor checks for companies |
| 23 | [Read-back words](tools/read-back-numbers.js) | Read a long number over the phone and compare three words at the end. | Nobody wants to hear 22 digits twice. Three words are enough to catch a mistake. | IBAN checkers, which only test the number itself |
| 24 | [Only you know](tools/only-you-know.js) | Find the jobs at home that only one person can do. | Companies plan for this. Families find out in the hospital car park. | articles about the “bus factor” |
| 25 | [Password fire drill](tools/password-fire-drill.js) | Practise the few passwords you must know by heart, before you need them. | With face unlock you type your main password twice a year, and then it is gone. | PINPal, a program for the command line |

### Rights & rules

| # | Tool | What it does | Why it is needed | Closest found |
|---|---|---|---|---|
| 26 | [Flight claim clock](tools/flight-claim-clock.js) | Deadlines and a letter under the EU rules for flights from October 2027. | The time to claim shrinks to nine months, and the airline gets 30 days to answer. | claim companies such as AirHelp, which keep a share |
| 27 | [Ask why a computer said no](tools/ask-why.js) | A letter asking for the reasons, and a person, after an automatic decision. | More loans, jobs and benefits are decided by software. In Europe you can ask why. | guides and general template letters |
| 28 | [Not my training data](tools/not-my-training-data.js) | A letter telling a company not to train AI on your posts and photos. | Each company hides the switch in a different place, or has none. | guides for single companies |
| 29 | [Goodbye, old number](tools/number-goodbye.js) | Change your phone number without locking yourself out. | Old numbers are given to new people, and so are your login codes. | – |
| 30 | [Recording rules sign](tools/recording-rules-sign.js) | Make a clear, kind sign about smart glasses and recorders for your place. | Glasses with cameras look like normal glasses. “No photos” signs do not mention them. | – |
| 31 | [Support sunset](tools/support-sunset.js) | Compare devices by the cost for each year they still get security updates. | The cheap phone is the expensive one when its updates end next spring. | the Which? phone support checker, which shows dates only |
| 32 | [Age check chooser](tools/age-check-chooser.js) | Pick the age check that gives away the least about you. | More sites ask your age. A face scan, an ID photo and a wallet are not equally private. | an EFF guide that compares the methods |
| 33 | [Cancel maze](tools/cancel-maze.js) | Count every trick on the way out of a subscription, and get a report. | “Hard to cancel” is an opinion. Eleven pages and three “are you sure” is a complaint. | – |
| 34 | [Photo OK list](tools/photo-ok-list.js) | Who is on the photo, and may you post it? Checks a whole album at once. | Face search makes every group photo a bit more permanent. | consent forms from Jotform and pixevety, a system for schools |

### Money & shopping

| # | Tool | What it does | Why it is needed | Closest found |
|---|---|---|---|---|
| 35 | [Why is my bill higher?](tools/why-is-my-bill-higher.js) | Splits a higher bill into price, days, use and fixed costs. | Bills say how much. They rarely say why. | – |
| 36 | [Same price for everyone?](tools/same-price-check.js) | Friends compare one price at the same moment and see what the higher ones share. | Prices can now differ by device, account or place. One person alone cannot see it. | – |
| 37 | [Shelf to till](tools/shelf-to-till.js) | Note shelf prices, paste the receipt, see what does not match. | Digital shelf labels can change between the shelf and the till. | – |
| 38 | [Secret budget](tools/secret-budget.js) | Find a budget for a group without anyone saying their number out loud. | The person with the least money usually says nothing, and pays too much. | group trip apps such as Kubu, which need accounts |
| 39 | [What is really in it](tools/what-is-really-in-it.js) | Work out how much of each ingredient a pack must contain. | “With real honey” can mean 0.5%. The order of the list gives it away. | the recipe estimator of Open Food Facts, for developers |
| 40 | [Family plan puzzle](tools/family-plan-puzzle.js) | Finds the cheapest mix of single and family plans for several people. | Four people pay for nine subscriptions, and two of them have free places left. | Subtracker, which splits the cost of one plan |
| 41 | [New card domino](tools/card-domino.js) | When a card runs out, see which payments fail first and which to let go. | A new card is the one moment when unwanted subscriptions end by themselves. | – |
| 42 | [Copycat reviews](tools/copycat-reviews.js) | Paste reviews and see which sentences were copied between them. | Paid reviews are often mixed from the same few sentences. | – |
| 43 | [Cash for a card outage](tools/card-outage-cash.js) | How much cash to keep, and in which notes. | When payments go down, a 100 note is almost useless. | official advice and articles |
| 44 | [Split by nights here](tools/nights-here-split.js) | Shares a bill by nights, guests and a fixed part. | One flatmate works away, another has a partner who never leaves. | a feature request on the Splitwise forum |
| 45 | [Fair ride split](tools/fair-ride-split.js) | Everyone pays only for the part of the ride they were in the car. | Equal splits make the first one out pay for the last one’s trip. | academic articles about sharing a taxi |
| 46 | [Used battery value](tools/used-battery-value.js) | What a second-hand e-bike battery is worth, and how long it will last. | Used e-bikes are everywhere, and the battery is half the price. | Upway, which values whole bikes |
| 47 | [Tare card](tools/tare-card.js) | Your containers with their empty weight, large enough to show at the counter. | From February 2027, takeaways in the EU must accept your own container. Nobody knows what it weighs. | till systems for shops, and Tarrific |

### Home & energy

| # | Tool | What it does | Why it is needed | Closest found |
|---|---|---|---|---|
| 48 | [Breaker hunt](tools/breaker-hunt.js) | Find what uses power all day by switching off one circuit at a time. | You do not need a gadget. The meter you have is enough. | paper worksheets from power companies such as BC Hydro |
| 49 | [Night leak test](tools/night-leak-test.js) | Two readings of the water meter show a hidden leak, and what it costs a year. | A running toilet is almost silent, and can cost more than your phone contract. | general water use calculators |
| 50 | [Charger drawer](tools/charger-drawer.js) | Match devices with chargers, and find the fewest you need to keep. | Everyone has a drawer of black bricks and no idea which one is safe. | – |
| 51 | [Cable sorter](tools/cable-sorter.js) | Test a USB-C cable with things you own, and get a label for it. | They all look the same. One charges a laptop, the next one only a lamp. | the WhatCable app for Mac, and testing hardware |
| 52 | [Cloud-off test](tools/cloud-off-test.js) | What in your home still works without internet, power, or its maker? | Smart devices die when their company does. Better to know before the front door does. | – |
| 53 | [Smart home move-out](tools/smart-home-move-out.js) | Hand over smart locks and cameras so that nobody keeps a key. | People move out and can still see the doorbell camera. | checklists in articles |
| 54 | [Robot-ready home](tools/robot-ready-home.js) | Check doors and edges, and see which rooms a home robot can reach. | Home robots are arriving in homes built for feet. The same check helps for a wheelchair. | buying guides for robot vacuums |
| 55 | [Shared charger rota](tools/shared-charger-rota.js) | One charger, four cars, one night: who plugs in when. | Apartment buildings get one or two chargers, and then the messages start. | apps such as Co Charger and Buzze, for renting out a charger |
| 56 | [One oven, many dishes](tools/one-oven-plan.js) | Groups dishes by temperature and counts back from the time you eat. | Every recipe thinks it has the oven to itself. | timers for several dishes, such as SimpleTime and CookSync |
| 57 | [Quiet hours deal](tools/quiet-hours-deal.js) | Finds the time for drums or drilling that hurts the neighbours least. | “Any time is bad” and “any time is fine” are both untrue. | – |
| 58 | [Thermostat truce](tools/thermostat-truce.js) | One temperature that is least bad for the least comfortable person. | The average makes the coldest person in the room very cold. | – |
| 59 | [Fewest laundry loads](tools/fewest-loads.js) | Groups washing by temperature, colour and weight into as few loads as possible. | Half-empty machines cost water, power and evenings. | – |
| 60 | [Repair ticket](tools/repair-ticket.js) | What to write down, try and bring before a repair. | Repair cafés are full, and half of the time goes into finding out what is wrong. | booking forms of single repair cafés |

### Emergencies

| # | Tool | What it does | Why it is needed | Closest found |
|---|---|---|---|---|
| 61 | [Outage food clock](tools/outage-food-clock.js) | Shows how long the fridge and freezer stay safe after the power goes out. | The table is on a website, and the website is out as well. | official charts without a clock |
| 62 | [Blackout ration](tools/blackout-ration.js) | Shares the battery you have among the devices you need, most important first. | A battery box lists watt-hours. You want to know if the breathing machine makes it to morning. | the Blackout Math app and the Anker calculator |
| 63 | [Flood lift order](tools/flood-lift-order.js) | What to carry upstairs first when water is coming. | With an hour and tired arms, the order matters more than the list. | checklists |
| 64 | [Grab route](tools/grab-route.js) | What to take in 2, 5, 15 or 60 minutes, sorted by room. | Lists tell you what matters. Under stress you need to know which room comes first. | fixed lists such as Utah’s |
| 65 | [Medicine heat budget](tools/medicine-heat-budget.js) | Adds up the hours a medicine was too warm. | One hot afternoon is often fine. Five of them may not be. | temperature loggers for pharmacies |
| 66 | [Cool room map](tools/cool-room-map.js) | Measure rooms with one thermometer, and see where to be at each hour. | The coolest room in the morning can be the hottest at five. | sensor sets, and a guide by a US research lab |
| 67 | [Say where I am](tools/say-where-i-am.js) | Turns your position into words you can read out in an emergency call. | Reading 46.55812 down a bad line goes wrong. Digit by digit works. | what3words, Locus Plus, and the emergency features in phones |
| 68 | [Check-in ring](tools/check-in-ring.js) | Makes sure everyone who needs a visit in a heatwave has two people. | “Someone will look in on her” often means nobody does. | printed buddy sheets |
| 69 | [Phones-dead plan](tools/phones-dead-plan.js) | Cards with a meeting point for when phones have no network. | At a festival or in a blackout, “I will call you” is not a plan. | articles with advice |
| 70 | [Battery drawer check](tools/lithium-drawer-check.js) | Which old batteries at home need action today. | Every home now has ten lithium batteries, and at least one is swelling. | official advice pages |

### Health & care

| # | Tool | What it does | Why it is needed | Closest found |
|---|---|---|---|---|
| 71 | [Care handover](tools/care-handover.js) | Only what changed since last time, so the next person sees it first. | A full page saying “fine, fine, fine” hides the one line that matters. | printable sheets |
| 72 | [Sibling care share](tools/sibling-care-share.js) | Makes visible who gives how much time and money for a parent. | The one who lives nearby does the most and hears the least about it. | – |
| 73 | [Doctor visit opener](tools/doctor-opener.js) | Your first 30 seconds with the doctor, with the biggest worry first. | People often mention what scares them only at the door. | question lists by healthdirect and AHRQ |
| 74 | [Quiet table finder](tools/quiet-table-finder.js) | Measure a few tables with your phone, and sit at the quietest. | In one restaurant, two tables can be as different as two restaurants. | SoundPrint, which rates whole restaurants |
| 75 | [Tap size finder](tools/tap-size-finder.js) | Finds the button size your fingers hit, and the setting for it. | People think they are bad with phones. Often the buttons are too small. | – |
| 76 | [How big is 7 mm?](tools/how-big-is-it.js) | Shows a size from a report in real size, next to things you know. | “A 7 mm nodule” is easier to live with when you can see it. | online rulers |
| 77 | [Bench to bench](tools/bench-to-bench.js) | Check whether you can sit down in time along a walk. | Maps show stairs and steep hills, but not where you can rest. | AccessMap, for kerbs and slopes in some cities |
| 78 | [Same ingredient twice](tools/same-ingredient-check.js) | Adds up one ingredient across several medicines. | A cold sachet and a headache tablet can be the same thing. | calculators for a single ingredient, and checkers for interactions |
| 79 | [One pharmacy trip](tools/one-pharmacy-trip.js) | The small extra amounts that bring all your medicines to one day. | Five medicines should not mean five trips a month. | software used inside pharmacies |

### Together

| # | Tool | What it does | Why it is needed | Closest found |
|---|---|---|---|---|
| 80 | [Least-regret vote](tools/least-regret-vote.js) | Choose what nobody minds, instead of what most people love. | Three people love sushi and one is allergic to fish. The vote says sushi. | score voting sites, which look at the average |
| 81 | [Leave-early agenda](tools/leave-early-agenda.js) | Orders meeting topics so that people can go as soon as possible. | Eight people sit through an hour for their ten minutes. | – |
| 82 | [Skill swap circle](tools/skill-swap-circle.js) | Finds circles where everyone gives one thing and gets another. | Ana can teach Ben, but Ben has nothing for Ana. With Chen it works. | MangoApps Skill Swap, which matches two people at a time |
| 83 | [Shift swap chain](tools/shift-swap-chain.js) | Finds swaps between three or more people that no pair could make. | You ask one by one, and everyone says no. Together it would work. | work apps with one-to-one swaps |
| 84 | [Group chat catch-up](tools/chat-catch-up.js) | From 300 messages: what is for you, what was decided, times and money. | Coming back to a busy chat takes half an hour, and an AI summary needs all your friends’ messages. | viewers and statistics for chat exports |
| 85 | [Reply debt](tools/reply-debt.js) | Who to answer first, and a first line that is not an excuse. | The longer you wait, the harder it gets, until you never answer. | Alfred, an assistant that reads your mail |
| 86 | [Bag shuffle](tools/bag-shuffle.js) | Moves things between bags until every bag is under its limit. | People kneel on the airport floor and do this by hand. | the Pack Perfect luggage calculator, which only adds up |
| 87 | [Rain plan shuffle](tools/rain-plan-shuffle.js) | Reorders your plans around rain, heat and fixed bookings. | Museum in the sun and boat in the rain is a very common holiday. | lists of rainy-day ideas and weather planners |
| 88 | [Real free time](tools/real-free-time.js) | What is left of your day after travel and recovery. | A calendar shows 25 free minutes between two trips as free time. | the buffers in Reclaim and Calendly |
| 89 | [Feed taste test](tools/feed-taste-test.js) | Tap once for each post, and see what your feed really gives you. | Apps count your minutes, but not what they were worth. | – |

### Memory & files

| # | Tool | What it does | Why it is needed | Closest found |
|---|---|---|---|---|
| 90 | [Explain it back](tools/explain-it-back.js) | Explain from memory, and see which ideas you left out. No AI. | Reading an explanation feels like knowing it. | AI tools such as Reexplain and TeachBack |
| 91 | [Speech trimmer](tools/speech-trimmer.js) | Cuts whole parts until your speech fits the time. | Everyone writes five minutes for a three-minute slot, and then talks faster. | AI text shorteners |
| 92 | [Will it open in 2050?](tools/will-it-open-in-2050.js) | Checks your files for formats that may not survive. | Your photos may last longer than the program that opens them. | advice by archives and libraries |
| 93 | [Photo loss drill](tools/photo-loss-drill.js) | Five bad days, and what each one would delete forever. | “It is in the cloud” is only one copy. | the StoredBits backup planner |
| 94 | [Date mix-up catcher](tools/date-mix-up-catcher.js) | Finds dates and times in a message that people will misread. | 03/04 is two different days, and “next Friday” is as well. | code libraries for developers |
| 95 | [Handover card](tools/handover-card.js) | A card for something you sell or give away, with its history in a QR code. | Things live longer when the next owner knows what the last one knew. | Phonecheck reports, for phones only |
| 96 | [Tap square 14](tools/tap-square-14.js) | Puts numbers on a screenshot, so you can help someone by phone. | “The little wheel at the top. No, the other top.” | the Grid # app, and the number grid in iPhone Voice Control |
| 97 | [Turning 18, online](tools/grown-up-accounts.js) | Hand over the accounts you ran for your child, in the right order. | The first children with an online life from birth are growing up now. | general checklists for turning 18 |

### Getting around

| # | Tool | What it does | Why it is needed | Closest found |
|---|---|---|---|---|
| 98 | [Latest moment to leave](tools/latest-moment-to-leave.js) | Counts back through trams and trains to the last minute you can stay. | Trip planners show one journey. You want to know what happens if you miss it. | “arrive by” in trip planners |
| 99 | [Charge here or drive on?](tools/charge-here-or-next.js) | Compares the queue here with the next charger. | Six cars are waiting. Is the next charger worth 28 kilometres? | route planners such as A Better Route Planner, which do not see the queue before you |
| 100 | [Shady side of the street](tools/shady-side.js) | Which side of the street is in the shade, now and later. | On a 38 degree day, crossing the road is the cheapest cooling there is. | ShadeMap, a full map |

## Dates these tools rely on

- 12 February 2027: takeaways in the EU must accept your own container.
- 18 February 2027: replaceable batteries in new devices, and a battery passport for e-bikes and electric cars in the EU.
- 23 October 2027: new EU air passenger rules, Regulation (EU) 2026/2202: nine months to claim, 30 days to answer.
- 11 December 2027: the Cyber Resilience Act, with a stated support period for connected products.

Source: [European Consumer Centre Germany](https://www.evz.de/aktuelles/pressemitteilungen/neue-eu-regeln-2027/). Fridge and freezer limits come from
the US Centers for Disease Control and Prevention, the comparison of age checks from the Electronic Frontier Foundation.

Money, health and legal results are general help, not professional advice. Several rest on simple assumptions, which each
page names below its result.

## Dropped, because good tools exist

Rotating family code word, hiding personal data before a chat, hidden prompt detector, comparing two AI answers, queue
timer, attendance estimator, bathroom schedule, move-in photos, scope creep log, ghost job check, tip check, instalment
tracker, overlapping AI subscriptions, lookalike link check, when to open windows, cost of free apps, smoke clearance,
crowd density, chore division, carpool rota, potluck list, comparing terms and conditions, AI contribution label, cheapest
hour to run machines, fare comparison, dose times across time zones, reading settings, risk explainer, ramp slope, mutual
yes, fading text, interruption counter, key holder map, dentist signal, pacing planner, a week against AI, account
clean-up, rating comparison.

## Code

- `catalog.js`: name, text and closest existing things for each tool.
- `kit.js`: fields, results, storage and helpers. A tool calls `T(slug, { fields, run })`; `run` gets the values and returns blocks.
- `tools/`: one file for each tool, loaded when it is opened.
- `lib/qrcode.js`: [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 2.0.4 (MIT).
- `tests/run.js`: opens all tools in Chromium at phone size: `npm i playwright && node tests/run.js`.

The online counter and donate bar of the other Hello pages is left out here on purpose, because the bar contacts outside servers
and people type private things into these tools.
