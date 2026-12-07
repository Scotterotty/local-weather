"use strict";
// Chores: a chore chart of jobs (each a set of daily, one-day and weekly chores) where every name moves one job to the right
// each week (monthly jobs each month), a shared list of yearly chores, with swaps, a joke, riddle and fun fact of the day, and a slide-out
// "what to wear" panel fed by the live forecast. Everything is saved on this device only (lw.chores).
// Globals it reads from index.html: $, store, lastData, t, cToF. It adds window.showChores and window.refreshChoresWeather.
// Wrapped in an IIFE because top-level const names collide across classic scripts.
(() => {
  const KEY = "lw.chores";
  const KID_COLORS = ["#8b5cf6", "#0d9488", "#ea580c", "#2563eb", "#db2777", "#65a30d", "#0891b2", "#a16207"];
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  // Weekly and monthly jobs. Names move one job to the right each week or month.
  // Yearly chores are different: one shared list, not assigned to anyone, ticked off once each sometime that year.
  const GROUPS = [["week", "Weekly jobs", "week"], ["month", "Monthly jobs", "month"]];
  // When a chore in a weekly job is due: every day, one day of the week (0 = Monday), or any time that week.
  const WHEN = [["d", "Every day"], ...DAYS.map((d, i) => [String(i), d + "s"]), ["w", "Once a week"]];

  // Generic starting point, laid out like a paper chore chart. Real names and chores are typed in the app and stay on the device.
  const item = (t, when) => ({ t, when });
  const DEF = {
    kids: ["Kid 1", "Kid 2", "Kid 3", "Kid 4"],
    week: [
      [item("Load the dishwasher", "d"), item("Change your sheets", "1"), item("Vacuum your bedroom", "2"), item("Vacuum the family room", "w")],
      [item("Feed the pets", "d"), item("Change your sheets", "1"), item("Vacuum your bedroom", "2"), item("Clean the microwave and stove", "3")],
      [item("Set the table", "d"), item("Empty the kitchen trash", "d"), item("Put the trash bins out", "6"), item("Mop the floors", "w")],
      [item("Empty the dishwasher", "d"), item("Clear the dinner table", "d"), item("Change your sheets", "1"), item("Wash the windows", "w")]
    ],
    month: [[item("Oil the dining table")], [item("Dust the shelves")]],
    yearly: [item("Clean the window screens"), item("Wash the windows"), item("Clean the fan blades"), item("Clean cobwebs off the ceilings"), item("Scrub the walls")]
  };

  // One joke and one fun fact a day, picked by date (the day turns over at 6 AM). They repeat after a couple of months.
  const JOKES = [
    ["Why did the scarecrow win an award?", "He was outstanding in his field."],
    ["What do you call a bear with no teeth?", "A gummy bear."],
    ["What do you call cheese that isn't yours?", "Nacho cheese."],
    ["Why did the bicycle fall over?", "It was two tired."],
    ["What do you call a sleeping dinosaur?", "A dino-snore."],
    ["Why don't eggs tell jokes?", "They'd crack each other up."],
    ["What did the ocean say to the beach?", "Nothing, it just waved."],
    ["Why did the cookie go to the doctor?", "It felt crummy."],
    ["What do you call a fish wearing a bowtie?", "Sofishticated."],
    ["How do you make a tissue dance?", "Put a little boogie in it."],
    ["Why did the math book look sad?", "It had too many problems."],
    ["What's orange and sounds like a parrot?", "A carrot."],
    ["What do you call a dinosaur that crashes his car?", "Tyrannosaurus wrecks."],
    ["What did one wall say to the other?", "I'll meet you at the corner."],
    ["Why are ghosts bad liars?", "You can see right through them."],
    ["What do you call a pig that does karate?", "A pork chop."],
    ["What do you get when you cross a snowman and a vampire?", "Frostbite."],
    ["What has hands but can't clap?", "A clock."],
    ["Why was the broom late?", "It over-swept."],
    ["What do elves learn in school?", "The elf-abet."],
    ["What do you call a boomerang that won't come back?", "A stick."],
    ["Why did the tomato turn red?", "It saw the salad dressing."],
    ["What kind of tree fits in your hand?", "A palm tree."],
    ["What's a cat's favorite color?", "Purr-ple."],
    ["What do you call a snowman in July?", "A puddle."],
    ["Why did the banana go to the doctor?", "It wasn't peeling well."],
    ["How does the moon cut his hair?", "Eclipse it."],
    ["What do you call a bee that can't make up its mind?", "A maybe."],
    ["Why did the kid bring a ladder to school?", "He wanted to go to high school."],
    ["What do you call a dog magician?", "A labracadabrador."],
    ["Why can't a nose be 12 inches long?", "Because then it would be a foot."],
    ["What did the traffic light say to the car?", "Don't look, I'm changing!"],
    ["Why did the music teacher need a ladder?", "To reach the high notes."],
    ["What's a computer's favorite snack?", "Microchips."],
    ["What do you call an alligator in a vest?", "An investigator."],
    ["Why do bees have sticky hair?", "They use honeycombs."],
    ["What did the zero say to the eight?", "Nice belt."],
    ["What do you call a sleeping bull?", "A bulldozer."],
    ["Why did the picture go to jail?", "It was framed."],
    ["What do you call a fake noodle?", "An impasta."],
    ["What did the baby corn say to the mama corn?", "Where's popcorn?"],
    ["Why was the computer cold?", "It left its windows open."],
    ["What did the janitor say when he jumped out of the closet?", "Supplies!"],
    ["Why do cows wear bells?", "Because their horns don't work."],
    ["What do you call two birds in love?", "Tweethearts."],
    ["What's a ghost's favorite fruit?", "Boo-berries."],
    ["Why was the belt arrested?", "It held up a pair of pants."],
    ["What kind of shoes do spies wear?", "Sneakers."],
    ["Why did the skeleton skip the party?", "He had no body to go with."],
    ["What do you call a duck that gets all A's?", "A wise quacker."],
    ["What do you call a lazy kangaroo?", "A pouch potato."],
    ["Why did the chicken join a band?", "It had the drumsticks."],
    ["What do you call a witch at the beach?", "A sand-witch."],
    ["Why do fish live in salt water?", "Because pepper makes them sneeze."],
    ["Why couldn't the pony talk?", "He was a little hoarse."],
    ["What did the buffalo say when his son left for school?", "Bison."],
    ["How do you organize a space party?", "You planet."],
    ["Why did the cat sit on the computer?", "To keep an eye on the mouse."],
    ["How does a penguin build its house?", "Igloos it together."],
    ["Why did the pizza maker go broke?", "He just couldn't make enough dough."],
    ["What do you call a pile of kittens?", "A meow-ntain."],
    ["Why don't skeletons fight each other?", "They don't have the guts."],
    ["Why did the orange stop rolling?", "It ran out of juice."],
    ["Knock knock. Who's there? Boo. Boo who?", "Don't cry, it's only a joke!"],
    ["Knock knock. Who's there? Lettuce. Lettuce who?", "Lettuce in, it's cold out here!"],
    ["What do you call a train carrying bubble gum?", "A chew-chew train."],
    ["Why was the math teacher late?", "She took the rhombus."],
    ["What do you call a cow with no legs?", "Ground beef."],
    ["Why did the golfer bring two pairs of pants?", "In case he got a hole in one."],
    ["What do you call a sheep with no legs?", "A cloud."],
    ["What did the sink say to the faucet?", "You're a real drip."],
    ["Why did the student eat his homework?", "The teacher said it was a piece of cake."],
    ["What do you call a droid that takes the long way around?", "R2 detour."],
    ["What is a vampire's favorite fruit?", "A blood orange."],
    ["Why is the sidewalk so tired?", "Everybody walks all over it."]
  ];
  const FACTS = [
    "An octopus has three hearts and blue blood.",
    "Honey can last for thousands of years without spoiling, because it has so little water in it.",
    "A day on Venus is longer than a year on Venus.",
    "Bananas are berries, but strawberries are not.",
    "Sharks were swimming in the oceans before there were trees on Earth.",
    "A group of flamingos is called a flamboyance.",
    "Wombats are the only animals known to make cube-shaped poop.",
    "On a hot day the Eiffel Tower can grow a few inches taller, because metal expands when it heats up.",
    "Lightning can be about five times hotter than the surface of the Sun.",
    "Butterflies taste with their feet.",
    "Cows have best friends, and they get less stressed when their friend is nearby.",
    "The Moon is drifting away from Earth by about an inch and a half every year.",
    "A giraffe has the same number of neck bones as you do: seven. Theirs are just much longer.",
    "Crows can recognize human faces and remember who was kind or unkind to them.",
    "Sea otters sometimes hold hands while they sleep so they don't drift apart.",
    "Dolphins sleep with half of their brain at a time.",
    "Polar bears have black skin under their white-looking fur.",
    "Saturn is so light for its size that it would float in a bathtub, if you could find one big enough.",
    "The Sun holds about 99.8% of all the mass in our whole solar system.",
    "Sunlight takes about eight minutes to reach Earth.",
    "A year on Mercury lasts only 88 Earth days.",
    "Jupiter's Great Red Spot is a giant storm wider than Earth, and it has been swirling for hundreds of years.",
    "Astronauts can grow up to two inches taller in space, because their spines stretch out without gravity.",
    "Honeybees do a wiggle dance to tell their friends where the flowers are.",
    "Ants can carry things that weigh many times more than they do.",
    "Dragonflies were flying around before the dinosaurs.",
    "Some kinds of bamboo can grow almost three feet in a single day.",
    "Coast redwood trees can grow taller than 350 feet.",
    "Cheetahs are the fastest land animals and can run about 60 miles per hour.",
    "Elephants can't jump.",
    "Owls can turn their heads about 270 degrees, which is almost all the way around.",
    "A giraffe's tongue is about 20 inches long and is dark purple.",
    "Fireflies make light without making much heat. That's called cold light.",
    "Ice floats because frozen water takes up more space than liquid water.",
    "Popcorn pops because the tiny drop of water inside turns to steam and bursts the kernel.",
    "Carrots used to be purple or yellow. Orange ones came later.",
    "Apples float because about a quarter of an apple is air.",
    "A pineapple takes about two years to grow.",
    "A group of owls is called a parliament.",
    "A group of kangaroos is called a mob.",
    "Seahorse dads carry the babies, not the moms.",
    "Emperor penguin dads keep the egg warm on top of their feet.",
    "The space station circles Earth about every 90 minutes, so astronauts see about 16 sunrises a day.",
    "A camel's hump stores fat, not water.",
    "Your brain uses about a fifth of all the energy your body makes.",
    "The smallest bones in your body are in your ears. The tiniest one is about the size of a grain of rice.",
    "Babies are born with about 300 bones, but grown-ups have 206, because some bones join together.",
    "A peregrine falcon can dive faster than 200 miles per hour.",
    "Bats are the only mammals that can truly fly.",
    "An octopus can squeeze through any space bigger than its beak.",
    "Antarctica is the biggest desert in the world, because it gets so little rain or snow.",
    "The Pacific Ocean is bigger than all of Earth's land put together.",
    "Sound travels about four times faster through water than through air.",
    "You can guess how far away lightning is: every five seconds between the flash and the thunder is about one mile.",
    "A rainbow is really a full circle. From the ground we usually see only the top half.",
    "A cloud can weigh more than a million pounds. It floats because that weight is spread out over a huge space.",
    "Hummingbirds can fly backward and hover in place.",
    "Koalas have fingerprints that look a lot like human fingerprints.",
    "A dog's nose print is one of a kind, just like a human fingerprint.",
    "Goldfish can remember things for months.",
    "A shrimp's heart is in its head.",
    "Starfish don't have a brain.",
    "Baby spiders can travel through the air by floating on strands of silk.",
    "Footprints on the Moon could last for millions of years, because there's no wind or rain to wash them away.",
    "The Sahara Desert used to be green, with lakes and grasslands, thousands of years ago.",
    "Alaska has more coastline than all the other US states put together.",
    "A teaspoon of material from a neutron star would weigh billions of tons.",
    "The top of Mount Everest is about 29,000 feet above sea level.",
    "Your stomach makes a new lining every few days.",
    "People blink about 15 to 20 times a minute.",
    "Your skin is your body's biggest organ.",
    "Some kinds of turtles can take in oxygen through their back ends.",
    "Venus is hotter than Mercury, even though it's farther from the Sun, because its thick air traps heat.",
    "A blue whale is the biggest animal known to have ever lived on Earth.",
    "Some penguins give their mate a pebble as a gift.",
    "Cats can't taste sweet things.",
    "Lightning strikes somewhere on Earth about 100 times every second.",
    "Every snowflake has six sides or points.",
    "Earth spins at about 1,000 miles per hour at the equator, and you don't feel a thing.",
    "Olympus Mons, a volcano on Mars, is about two and a half times as tall as Mount Everest.",
    "Venus spins backward compared with most of the other planets."
  ];

  // One riddle a day for ages about 11 to 15: wordplay, logic and lateral-thinking puzzles.
  const RIDDLES = [
    ["The more you take, the more you leave behind. What are they?", "Footsteps."],
    ["What can you break, even if you never pick it up or touch it?", "A promise."],
    ["What is so fragile that saying its name breaks it?", "Silence."],
    ["I have cities, but no houses. I have mountains, but no trees. I have water, but no fish. What am I?", "A map."],
    ["What comes once in a minute, twice in a moment, but never in a thousand years?", "The letter M."],
    ["Forward I am heavy, but backward I am not. What am I?", "The word “ton” (backward it’s “not”)."],
    ["What 5-letter word becomes shorter when you add two letters to it?", "Short (shorter)."],
    ["Mary's father has five daughters: Nana, Nene, Nini and Nono. What is the fifth daughter's name?", "Mary."],
    ["How many times can you subtract 10 from 100?", "Once. After that you're subtracting from 90."],
    ["A man pushes his car to a hotel and tells the owner he's bankrupt. Why?", "He's playing Monopoly."],
    ["Two fathers and two sons go fishing. They catch three fish and each gets one. How?", "There are only three people: a grandfather, his son and his grandson."],
    ["A girl has as many brothers as sisters, but each brother has only half as many brothers as sisters. How many brothers and sisters are in the family?", "Four sisters and three brothers."],
    ["What word is spelled wrong in every dictionary?", "“Wrong.”"],
    ["I'm light as a feather, yet the strongest person can't hold me for more than a few minutes. What am I?", "Your breath."],
    ["What has 13 hearts but no other organs?", "A deck of cards."],
    ["If you multiply all the numbers on a phone keypad together, what do you get?", "Zero (there's a 0 on it)."],
    ["A doctor and a bus driver are both in love with the same woman, Sarah. The bus driver goes on a week-long trip and gives Sarah seven apples. Why?", "An apple a day keeps the doctor away."],
    ["What can run but never walks, has a mouth but never talks, has a head but never weeps, and has a bed but never sleeps?", "A river."],
    ["You see a boat full of people, yet there isn't a single person on board. How?", "Everyone on it is married."],
    ["What gets bigger the more you take away from it?", "A hole."],
    ["A man is looking at a photo. Someone asks who it is. He says, “Brothers and sisters I have none, but that man's father is my father's son.” Who is in the photo?", "His son."],
    ["What can you hold in your left hand but never in your right hand?", "Your right elbow."],
    ["A rooster lays an egg exactly on the peak of a barn roof. Which side does it roll down?", "Neither. Roosters don't lay eggs."],
    ["What has a neck but no head, two arms but no hands?", "A shirt."],
    ["I am an odd number. Take away one letter and I become even. What number am I?", "Seven (take away the s: “even”)."],
    ["What word contains all 26 letters but has only three syllables?", "Alphabet."],
    ["A clerk at a butcher shop is 5'10\" tall and wears size 13 shoes. What does he weigh?", "Meat."],
    ["How can you drop a raw egg onto a concrete floor without cracking it?", "Concrete floors are very hard to crack."],
    ["Which is heavier: a pound of feathers or a pound of bricks?", "Neither. They both weigh a pound."],
    ["If there are three apples and you take away two, how many apples do you have?", "Two, the ones you took."],
    ["What belongs to you, but other people use it more than you do?", "Your name."],
    ["What has an eye but cannot see, and is the calmest part of a storm?", "A hurricane."],
    ["The person who makes it doesn't want it. The person who buys it doesn't use it. The person who uses it doesn't know it. What is it?", "A coffin."],
    ["I speak without a mouth and hear without ears. I have no body, but I come alive with the wind. What am I?", "An echo."],
    ["What has keys but can't open locks, space but no room, and you can enter but not go inside?", "A keyboard."],
    ["Throw away the outside and cook the inside, then eat the outside and throw away the inside. What is it?", "Corn on the cob."],
    ["If you have me, you want to share me. If you share me, you haven't got me. What am I?", "A secret."],
    ["Turn me on my side and I am everything. Cut me in half and I am nothing. What am I?", "The number 8 (∞ on its side, 0s when cut in half)."],
    ["What comes down but never goes up?", "Rain."],
    ["Before Mount Everest was discovered, what was the highest mountain in the world?", "Mount Everest. It was still the highest, just not yet measured."],
    ["A man was outside in the rain with no umbrella or hat, yet not a single hair on his head got wet. How?", "He was bald."],
    ["You're in a race and you pass the person in second place. What place are you in now?", "Second."],
    ["What can travel all around the world while staying in one corner?", "A stamp."],
    ["How many months have 28 days?", "All twelve."],
    ["Using only addition, how can you add eight 8s to get 1,000?", "888 + 88 + 8 + 8 + 8 = 1,000."],
    ["A bat and a ball cost $1.10 in total. The bat costs $1.00 more than the ball. How much does the ball cost?", "5 cents (the bat is $1.05)."],
    ["If it takes 5 machines 5 minutes to make 5 widgets, how long would it take 100 machines to make 100 widgets?", "5 minutes."],
    ["A lily pad patch doubles in size every day. It covers the whole lake on day 48. On what day did it cover half the lake?", "Day 47."],
    ["What is always coming but never arrives?", "Tomorrow."],
    ["What word starts with E, ends with E, but usually contains only one letter?", "Envelope."],
    ["What has many teeth but can't bite, and helps you look your best?", "A comb."],
    ["What do the numbers 11, 69 and 88 have in common?", "They read the same upside down."],
    ["A cowboy rides into town on Friday, stays three days, and leaves on Friday. How?", "His horse is named Friday."],
    ["What 4-letter word can be written forward, backward or upside down, and can still be read from left to right?", "NOON."],
    ["What goes through cities and fields but never moves?", "A road."],
    ["Which word in the English language becomes shorter when it is lengthened?", "Short."],
    ["What can fill a room but takes up no space?", "Light."],
    ["I have branches, but no fruit, trunk or leaves. What am I?", "A bank."],
    ["What begins with T, ends with T, and has T in it?", "A teapot."],
    ["The day before yesterday I was 13. Next year I'll be 16. How is that possible?", "Today is January 1 and my birthday is December 31."],
    ["A woman shoots her husband, holds him underwater for five minutes, then hangs him. Later they go out to dinner. How?", "She took his photo, developed it and hung it up to dry."],
    ["Three doctors say Robert is their brother. Robert says he has no brothers. Who is lying?", "Nobody. The doctors are his sisters."],
    ["What can be cracked, made, told and played?", "A joke."],
    ["Feed me and I live, give me a drink and I die. What am I?", "Fire."],
    ["I have a head and a tail that will never meet. Having too many of me is always a treat. What am I?", "A coin."],
    ["What number comes next: 1, 11, 21, 1211, 111221, ...?", "312211. Each line describes the one before it (“one 1” = 11, “two 1s” = 21, ...)."],
    ["What is the next letter in this series: O, T, T, F, F, S, S, E, ...?", "N (One, Two, Three, Four, Five, Six, Seven, Eight, Nine)."],
    ["A word I know, six letters it contains. Remove one letter and twelve remains. What is it?", "Dozens."],
    ["Poor people have it. Rich people need it. If you eat it, you die. What is it?", "Nothing."],
    ["What runs around the whole yard without moving?", "A fence."]
  ];

  // ---------- small helpers ----------
  const mod = (a, n) => ((a % n) + n) % n;
  const pad = (n) => String(n).padStart(2, "0");
  const ymd = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const parse = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d, 12); };
  const dayNum = (d) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
  const monthKey = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1);
  const monday = (d) => { const x = new Date(d); x.setDate(x.getDate() - mod(x.getDay() + 6, 7)); x.setHours(12, 0, 0, 0); return x; };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const newId = () => "n" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const noon = (d) => { const x = new Date(d); x.setHours(12, 0, 0, 0); return x; };
  function h(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    for (const k in (attrs || {})) {
      const v = attrs[k];
      if (k === "class") e.className = v;
      else if (k === "style") e.setAttribute("style", v);
      else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else if (k === "checked" || k === "value" || k === "disabled") e[k] = v;
      else if (v !== undefined && v !== null && v !== false) e.setAttribute(k, v === true ? "" : v);
    }
    kids.flat().forEach((c) => { if (c != null) e.append(c.nodeType ? c : document.createTextNode(c)); });
    return e;
  }

  // ---------- the chart and saved state ----------
  // Like a paper chore chart: each job (a column on the chart) is a set of chores, some every day, some on one day of the
  // week, some once that week. Each week every name moves one job to the right, and the last job wraps back to the first.
  // Monthly and yearly jobs work the same way, moving each month or year. With more people than jobs, the extra people
  // sit out that turn and come back in as the names move.
  // Each group stores where each person sat (base[kid] = job position) in period p0; positions past the last job are "sitting out".
  const period = (g, d) => g === "week" ? Math.round((dayNum(monday(d)) - 4) / 7) : g === "month" ? d.getFullYear() * 12 + d.getMonth() : d.getFullYear();
  const isInt = (v) => Number.isInteger(v);
  function normItem(x, g, i) {
    const out = { id: String((x && x.id) || "i" + i + newId()), t: String((x && x.t) || "").slice(0, 80) };
    if (g === "week") out.when = WHEN.some((w) => w[0] === (x && x.when)) ? x.when : "w";
    return out;
  }
  // A job can stay with one person (job.pin) instead of rotating. Those jobs and people step out of the rotation, and
  // everyone else moves through the remaining jobs in order. ring() lists the rotating jobs and people.
  function ring(gr, N) {
    const pinned = new Set(gr.jobs.filter((j) => isInt(j.pin) && j.pin >= 0 && j.pin < N).map((j) => j.pin));
    const rotJobs = gr.jobs.map((j, i) => (isInt(j.pin) && j.pin >= 0 && j.pin < N) ? -1 : i).filter((i) => i >= 0);
    const rotKids = Array.from({ length: N }, (_, k) => k).filter((k) => !pinned.has(k));
    return { rotJobs, rotKids, L: Math.max(rotJobs.length, rotKids.length) };
  }
  function fixBase(gr, N) {
    const seen = new Set();
    gr.jobs.forEach((j) => { if (!isInt(j.pin) || j.pin < 0 || j.pin >= N || seen.has(j.pin)) j.pin = null; else seen.add(j.pin); });
    const { rotKids, L } = ring(gr, N), used = new Set(), base = Array(N).fill(0);
    rotKids.forEach((k) => { const v = gr.base[k]; if (isInt(v) && v >= 0 && v < L && !used.has(v)) { used.add(v); base[k] = v; } else base[k] = null; });
    rotKids.forEach((k) => { if (base[k] !== null) return; let p = 0; while (used.has(p)) p++; used.add(p); base[k] = p; });
    gr.base = base;
  }
  function normGroup(gr, g, N, defJobs) {
    gr = gr && Array.isArray(gr.jobs) ? gr : { jobs: defJobs.map((items) => ({ items })) };
    const out = {
      jobs: gr.jobs.slice(0, 12).map((j, ji) => ({ id: String((j && j.id) || newId() + ji), name: String((j && j.name) || "").slice(0, 30), pin: j && isInt(j.pin) ? j.pin : null, items: (j && Array.isArray(j.items) ? j.items : []).slice(0, 30).map((x, i) => normItem(x, g, i)) })),
      base: Array.isArray(gr.base) ? gr.base.slice() : [],
      p0: isInt(gr.p0) ? gr.p0 : period(g, new Date())
    };
    if (!Array.isArray(gr.base)) out.base = Array.from({ length: N }, (_, k) => k);
    fixBase(out, N);
    return out;
  }
  // Charts saved before jobs existed had one list each of daily, weekly and monthly chores that each rotated on their own.
  // Turn this week's assignments into one job per kid, so nobody's chores change on the day of the update.
  function migrate(c) {
    const N = c.kids.length, a = /^\d{4}-\d{2}-\d{2}$/.test(c.anchor || "") ? parse(c.anchor) : monday(new Date()), now = new Date();
    const shift = { w: Math.round((dayNum(monday(now)) - dayNum(monday(a))) / 7), m: (now.getFullYear() * 12 + now.getMonth()) - (a.getFullYear() * 12 + a.getMonth()) };
    const deal = (list, s) => { let r = 0; return (Array.isArray(list) ? list : []).map((x) => {
      const t = typeof x === "string" ? x : String((x && x.t) || ""), pin = x && isInt(x.pin) && x.pin >= 0 && x.pin < N ? x.pin : null;
      if (!t) return null;
      const who = pin !== null ? pin : mod(r++ + s, N);
      return { id: typeof x === "string" ? newId() : String(x.id || newId()), t, who };
    }).filter(Boolean); };
    const week = Array.from({ length: N }, () => ({ items: [] })), month = Array.from({ length: N }, () => ({ items: [] }));
    deal(c.daily, shift.w).forEach((x) => week[x.who].items.push({ id: x.id, t: x.t, when: "d" }));
    deal(c.weekly, shift.w).forEach((x) => week[x.who].items.push({ id: x.id, t: x.t, when: "w" }));
    deal(c.monthly, shift.m).forEach((x) => month[x.who].items.push({ id: x.id, t: x.t }));
    // Drop empty jobs, and seat each kid at the job that holds their chores (kids with none sit out until the names move).
    const seat = (jobs) => { const kept = jobs.map((j, k) => j.items.length ? k : -1).filter((k) => k >= 0); return { jobs: kept.map((k) => jobs[k]), base: jobs.map((_, k) => kept.indexOf(k)) }; };
    const w = seat(week), m = seat(month);
    return { v: 2, kids: c.kids, week: { jobs: w.jobs, base: w.base, p0: period("week", now) }, month: { jobs: m.jobs, base: m.base, p0: period("month", now) }, yearly: [] };
  }
  function normalize(c) {
    c = c || {};
    const kids = Array.isArray(c.kids) && c.kids.length >= 2 ? c.kids.map(String).slice(0, 8) : DEF.kids.slice();
    if (c.kids && c.v !== 2) c = migrate(Object.assign({}, c, { kids }));
    const out = { v: 2, kids };
    // The order people are listed in on the board. Only how they're shown: each person keeps their place in the
    // rotation, their chores and their color.
    const ord = Array.isArray(c.order) ? c.order.map(Number) : [];
    out.order = ord.length === kids.length && kids.every((_, k) => ord.includes(k)) ? ord : kids.map((_, k) => k);
    GROUPS.forEach(([g]) => { out[g] = normGroup(c[g], g, kids.length, DEF[g]); });
    // Earlier versions kept yearly chores as jobs that rotated; now they're one list nobody is assigned to.
    const yearly = Array.isArray(c.yearly) ? c.yearly : c.year && Array.isArray(c.year.jobs) ? c.year.jobs.flatMap((j) => (j && j.items) || []) : DEF.yearly;
    out.yearly = yearly.slice(0, 40).map((x, i) => normItem(x, "year", i));
    // Every chore needs its own id: checkmarks and swaps are saved by id. Charts converted from the first version could
    // reuse one (each old list numbered its chores from s0), so two chores in a job ticked together. Give repeats a new id.
    const seen = new Set();
    [...GROUPS.flatMap(([g]) => out[g].jobs.flatMap((j) => j.items)), ...out.yearly].forEach((it) => {
      while (seen.has(it.id)) it.id = newId();
      seen.add(it.id);
    });
    return out;
  }
  const saved = store.get(KEY);
  let cfg = normalize(saved && saved.cfg), checks = (saved && saved.checks) || {}, ovr = (saved && saved.cfg && saved.cfg.v === 2 && saved.ovr) || {};
  const save = () => { store.set(KEY, { cfg, checks, ovr }); shareWithWidget(); };
  // In the Android Chores app, hand the next two weeks of chores to the home-screen widget (it can't run this page's code).
  // Saved through Capacitor Preferences as lw.choresWidget right after each save (a microtask, so it runs once the whole
  // script has loaded); the app redraws the widget when it goes to the background.
  let widgetTimer = null;
  function shareWithWidget() {
    const prefs = window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform() ? window.Capacitor.Plugins && window.Capacitor.Plugins.Preferences : null;
    if (!prefs) return;
    if (widgetTimer) return;               // already queued for this turn
    widgetTimer = Promise.resolve().then(() => {
      widgetTimer = null;
      const days = {}, start = noon(new Date());
      for (let i = 0; i < 14; i++) {
        const d = addDays(start, i);
        days[ymd(d)] = cfg.kids.map((_, k) => tasksFor(k, d).map((x) => ({ t: x.it.t, tag: x.tag, done: !!checks[x.key] })));
      }
      // kids and days stay in person order (a widget set to one person remembers their number); order is how the board lists them.
      const data = { v: 1, saved: Date.now(), kids: cfg.kids.map((nm, k) => ({ n: nm, c: KID_COLORS[k % 8] })), order: cfg.order, days };
      prefs.set({ key: "lw.choresWidget", value: JSON.stringify(data) }).catch(() => {});
    });
  }
  save();           // keeps this week's line-up from moving on the next visit, and stores a migrated chart

  const n = () => cfg.kids.length;
  const okKid = (v) => isInt(v) && v >= 0 && v < n();
  const ringOf = (g) => ring(cfg[g], n());
  const ringLen = (g) => ringOf(g).L;
  const posOf = (g, k, date) => mod(cfg[g].base[k] + period(g, date) - cfg[g].p0, ringLen(g));
  const isPinned = (g, j) => okKid(cfg[g].jobs[j].pin);
  function jobHolder(g, j, date) {
    if (isPinned(g, j)) return cfg[g].jobs[j].pin;
    const rg = ringOf(g), idx = rg.rotJobs.indexOf(j), k = rg.rotKids.find((x) => posOf(g, x, date) === idx);
    return k === undefined ? -1 : k;
  }
  function jobOf(g, k, date) {
    const pj = cfg[g].jobs.findIndex((x) => x.pin === k);
    if (pj >= 0) return pj;
    const rg = ringOf(g), p = posOf(g, k, date);
    return p < rg.rotJobs.length ? rg.rotJobs[p] : -1;
  }
  const jobName = (g, j) => cfg[g].jobs[j].name || (g === "week" ? "Job " : "Monthly job ") + (j + 1);
  // Before adding or removing a person or a job, or changing which jobs stay put, pin everyone's spot to this period.
  function rebase(g) {
    const gr = cfg[g], p = period(g, new Date()), L = ringLen(g);
    gr.base = gr.base.map((b) => mod(b + p - gr.p0, L)); gr.p0 = p;
  }
  // Change the chart's shape without moving anyone: everyone keeps this period's job if it still exists and still rotates.
  // mutate(keep) can change the jobs, people and pins; keep[k] is the job object person k should keep holding.
  // Pass g = null to restructure every group at once (adding or removing a person); mutate then gets {week: keep, month: keep}.
  function restructure(g, mutate) {
    const now = new Date(), gs = g ? [g] : GROUPS.map((x) => x[0]), keeps = {};
    gs.forEach((x) => { rebase(x); keeps[x] = cfg.kids.map((_, k) => { const j = jobOf(x, k, now); return j >= 0 ? cfg[x].jobs[j] : null; }); });
    mutate(g ? keeps[g] : keeps);
    const N = n();
    gs.forEach((x) => {
      const gr = cfg[x], keep = keeps[x];
      gr.jobs.forEach((j) => { if (!(isInt(j.pin) && j.pin >= 0 && j.pin < N)) j.pin = null; });
      const rg = ring(gr, N);
      gr.base = cfg.kids.map((_, k) => { const ji = keep[k] ? gr.jobs.indexOf(keep[k]) : -1; return rg.rotJobs.indexOf(ji); });
      fixBase(gr, N);
    });
  }
  // Put kid k on rotating job j for the period of date. Whoever had it takes k's old spot, so it stays one name per job.
  function setHolder(g, j, k, date) {
    const gr = cfg[g], p = period(g, date) - gr.p0, L = ringLen(g), idx = ringOf(g).rotJobs.indexOf(j), cur = posOf(g, k, date), other = jobHolder(g, j, date);
    if (idx < 0) return;
    gr.base[k] = mod(idx - p, L);
    if (other >= 0 && other !== k) gr.base[other] = mod(cur - p, L);
  }
  const perKey = (scope, date) => scope === "d" ? "d:" + ymd(date) : scope === "w" ? "w:" + ymd(monday(date)) : scope === "m" ? "m:" + monthKey(date) : "y:" + date.getFullYear();
  const itemScopes = (g, it) => g === "month" ? ["m"] : it.when === "w" ? ["w"] : ["d", "w"];
  const applies = (g, it, date) => g !== "week" || it.when === "d" || it.when === "w" || Number(it.when) === mod(date.getDay() + 6, 7);
  // Who does a chore on a date: a swap wins, then whoever has its job.
  function itemHolder(g, j, it, date, noDay) {
    for (const s of itemScopes(g, it)) {
      if (noDay && s === "d") continue;
      const v = ovr[perKey(s, date) + ":" + it.id];
      if (okKid(v)) return v;
    }
    return jobHolder(g, j, date);
  }
  const checkKey = (g, it, date) => perKey(g === "month" ? "m" : it.when === "w" ? "w" : "d", date) + ":" + it.id;
  const tagFor = (g, it, date) => g === "month" ? "Monthly · " + MONTHS[date.getMonth()] : it.when === "d" ? "Daily" : it.when === "w" ? "This week" : DAYS[Number(it.when)];
  function tasksFor(k, date) {
    const out = [];
    const dow = mod(date.getDay() + 6, 7), dk = ymd(date);
    GROUPS.forEach(([g]) => cfg[g].jobs.forEach((job, j) => job.items.forEach((it) => {
      if (!it.t) return;
      // A one-day chore (Tuesday: change sheets) that wasn't ticked on its day stays on the list for the rest of that
      // week until someone ticks it. Ticking it saves on its own day, and it stays shown (done) for the day it was ticked.
      if (g === "week" && /^\d$/.test(it.when) && Number(it.when) < dow) {
        const due = addDays(monday(date), Number(it.when)), key = checkKey(g, it, due), c = checks[key];
        if (itemHolder(g, j, it, due) !== k || (c && c !== dk)) return;
        out.push({ g, j, it, key, tag: DAYS[Number(it.when)] + (c ? "" : " · not done yet"), late: !c, due });
        return;
      }
      if (!applies(g, it, date) || itemHolder(g, j, it, date) !== k) return;
      out.push({ g, j, it, key: checkKey(g, it, date), tag: tagFor(g, it, date) });
    })));
    // Chores show in the order they have in the editor; monthly chores come after the weekly job's.
    return out.sort((a, b) => (a.g === "month") - (b.g === "month"));
  }

  // ---------- parent PIN ----------
  // Swapping, adding and removing chores asks for a parent PIN. Only a salted hash is stored here, never the PIN itself.
  // This is a speed bump for kids on the same iPad, not real security: anyone who can open the browser tools can get around it.
  const PIN_HASH = "003b3e0c18243f13bf82eb99dfb342a76eb862ec373c047bd99e0838005a4ac2", PIN_SALT = "lw-chores-pin:", UNLOCK_MS = 5 * 60 * 1000;
  let unlockedUntil = 0, lockTimer = null, fails = 0, lockedOutUntil = 0;
  const isUnlocked = () => Date.now() < unlockedUntil;
  async function sha256(text) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
  }
  function relock() {
    unlockedUntil = 0; swap = null;
    const d = document.getElementById("chEditor"); if (d) d.hidden = true;
    const b = document.getElementById("chEditBtn"); if (b) b.hidden = false;
    const c = document.getElementById("chChart"); if (c) c.hidden = false;
    if (built) renderBoard();
  }
  function saveAndLock() {
    const a = document.activeElement;
    if (a && a.closest && a.closest("#chEd") && a.blur) a.blur();     // fires the field's change handler, which saves
    save();
    clearTimeout(lockTimer); relock();
    const c = document.getElementById("chChart"), note = document.getElementById("chSaved");
    if (note) { note.hidden = false; clearTimeout(saveAndLock.t); saveAndLock.t = setTimeout(() => { note.hidden = true; }, 4000); }
    window.scrollTo(0, 0);
  }
  function unlock() {
    unlockedUntil = Date.now() + UNLOCK_MS;
    clearTimeout(lockTimer); lockTimer = setTimeout(relock, UNLOCK_MS);
  }
  // Runs go() now if a parent unlocked in the last 5 minutes, otherwise asks for the PIN first.
  function requirePin(go, why) {
    if (isUnlocked()) { unlock(); go(); return; }
    const opener = document.activeElement;
    const msg = h("p", { class: "ch-pinmsg", role: "alert" }, "");
    const input = h("input", { type: "password", inputmode: "numeric", pattern: "[0-9]*", maxlength: "8", autocomplete: "off", "aria-label": "Parent PIN" });
    const close = () => { box.remove(); if (opener && opener.focus && document.contains(opener)) opener.focus(); };
    const submit = async () => {
      if (Date.now() < lockedOutUntil) { msg.textContent = "Too many tries. Wait a few seconds."; return; }
      let ok = false;
      try { ok = (await sha256(PIN_SALT + input.value.trim())) === PIN_HASH; }
      catch (e) { msg.textContent = "The PIN check needs a secure page (https)."; return; }
      if (ok) { fails = 0; close(); unlock(); go(); return; }
      fails++; input.value = "";
      if (fails >= 3) { lockedOutUntil = Date.now() + 30000; fails = 0; msg.textContent = "Wrong PIN. Try again in 30 seconds."; }
      else msg.textContent = "That PIN didn't match.";
      input.focus();
    };
    const box = h("div", { class: "ch-pin", role: "dialog", "aria-modal": "true", "aria-labelledby": "chPinT",
      onkeydown: (e) => { if (e.key === "Escape") close(); if (e.key === "Enter") submit(); } },
      h("div", { class: "ch-pincard" },
        h("h2", { id: "chPinT" }, "Parent PIN"),
        h("p", { class: "ch-sub" }, why || "Enter the PIN to make changes."),
        input, msg,
        h("div", { class: "ch-row" },
          h("button", { class: "ch-btn pri", type: "button", onclick: submit }, "Unlock"),
          h("button", { class: "ch-btn", type: "button", onclick: close }, "Cancel"))));
    document.body.append(box); input.focus();
  }

  // ---------- screen ----------
  let built = false, view = noon(new Date()), followToday = true, swap = null, punchOpen = "", riddleOpen = "", lastAdded = null, lastMoved = null;
  const root = () => document.getElementById("choresRoot");
  const q = (id) => document.getElementById(id);

  function addStyles() {
    const s = document.createElement("style");
    s.textContent = `
.ch { display: grid; grid-template-columns: minmax(0, 1fr); gap: 22px; min-width: 0; }
.ch h2.label { margin: 0; }
.ch-sub { color: var(--muted); font-size: .85rem; }
.ch-pane[hidden], .ch-det[hidden], #chChart[hidden], .ch-btn[hidden] { display: none !important; }
.ch-pane { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; min-width: 0; }
.ch-h { margin: 0; font: 700 1.5rem var(--display); }
.ch-h:focus { outline: none; }
/* Today: date, week strip and person picker */
.ch-top { display: flex; align-items: center; gap: 10px; }
.ch-title { flex: 1; min-width: 0; }
.ch-title h2 { margin: 0; font: 700 2rem/1.1 var(--display); }
.ch-title h2:focus { outline: none; }
.ch-icon { min-width: 44px; min-height: 44px; padding: 0; border-radius: 22px; display: inline-grid; place-items: center; background: var(--surface); }
.ch-icon svg { width: 22px; height: 22px; }
.ch-strip { display: grid; grid-template-columns: 44px minmax(0, 1fr) 44px; gap: 4px; align-items: center; }
.ch-strip .ch-icon { background: transparent; border-color: transparent; color: var(--muted); }
.ch-days { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; }
.ch-day { background: transparent; border: 1px solid transparent; min-height: 54px; border-radius: 14px; padding: 4px 0; display: flex; flex-direction: column; align-items: center; justify-content: center; line-height: 1.1; gap: 2px; }
.ch-day small { font: 600 .7rem var(--body); color: var(--muted); text-transform: uppercase; }
.ch-day b { font: 700 1.05rem var(--body); }
.ch-day.today:not([aria-pressed="true"]) { border-color: var(--accent); }
.ch-day.today:not([aria-pressed="true"]) b { color: var(--accent); }
.ch-day[aria-pressed="true"] { background: var(--accent); border-color: var(--accent); color: var(--bg); }
.ch-day[aria-pressed="true"] small { color: var(--bg); opacity: .85; }
.ch-who { display: flex; gap: 8px; overflow-x: auto; scrollbar-width: none; margin: 0 -16px; padding: 2px 16px 4px; scroll-padding: 16px; }
.ch-who::-webkit-scrollbar { display: none; }
.ch-chip { flex: none; min-height: 44px; padding: 0 14px; border-radius: 22px; display: inline-flex; align-items: center; gap: 8px; font-weight: 700; background: var(--surface); border: 1.5px solid var(--line); white-space: nowrap; }
.ch-chip i { width: 10px; height: 10px; border-radius: 50%; background: var(--kc); }
.ch-chip small { font: 600 .75rem var(--body); color: var(--muted); }
.ch-chip[aria-pressed="true"] { border-color: var(--kc, var(--accent)); box-shadow: inset 0 0 0 1px var(--kc, var(--accent)); background: color-mix(in srgb, var(--kc, var(--accent)) 14%, var(--surface)); }
/* Each person's list */
.ch-kidhead { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
.ch-kid h3 { margin: 0; font: 700 1.6rem var(--display); color: var(--kc-ink); }
.ch-kids.one .ch-kid h3 { font-size: 2rem; }
.ch-count { font: 700 .85rem var(--body); color: var(--muted); }
.ch-kid.alldone .ch-count { color: var(--kc-ink); }
.ch-bar { height: 8px; border-radius: 4px; background: var(--kc-tint); overflow: hidden; margin-top: -6px; }
.ch-bar span { display: block; height: 100%; background: var(--kc); border-radius: 4px; transition: width .3s ease; }
.ch-swapbtn { width: 44px; height: 44px; margin: -8px -6px -8px 0; padding: 0; border-radius: 22px; border: none; background: transparent; color: var(--kc-ink); display: grid; place-items: center; opacity: .7; }
.ch-swapbtn svg { width: 20px; height: 20px; }
.ch-swapbtn[aria-expanded="true"] { background: var(--kc); color: var(--bg); opacity: 1; }
.ch-task { align-items: center; }
.ch-kids:not(.one) .ch-task { padding: 10px 12px; min-height: 48px; }
.ch-kids:not(.one) .ch-kid { gap: 10px; }
/* Chart, fun and weather */
.ch-charttop { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 4px; }
.ch-daily { display: grid; gap: 16px; }
.ch-daily .panel { display: flex; flex-direction: column; gap: 6px; }
.ch-daily p { font-size: 1.15rem; line-height: 1.45; }
.ch-daily button { align-self: flex-start; }
.ch-wx { display: grid; gap: 18px; }
/* The view switcher: a bar at the top of the Chores tab on the website, the bottom bar in the Chores app */
.ch-seg { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 4px; padding: 4px; background: var(--surface); border: 1px solid var(--line); border-radius: 16px; position: sticky; top: 8px; z-index: 12; }
.ch-seg button { all: unset; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px; min-height: 44px; border-radius: 12px; font: 600 .85rem var(--body); color: var(--muted); }
.ch-seg button svg { width: 20px; height: 20px; }
.ch-seg button[aria-current="page"] { background: var(--accent); color: var(--bg); }
.ch-seg button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
@media (max-width: 420px) { .ch-seg button { flex-direction: column; gap: 2px; font-size: .72rem; min-height: 52px; } }
body.ch-app main > header { display: none; }
body.ch-app main { padding-top: max(12px, env(safe-area-inset-top)); padding-bottom: calc(80px + env(safe-area-inset-bottom)); }
body.ch-app .ch-tabs button { max-width: none; }
.ch-btn { min-height: 44px; padding: 0 16px; border-radius: 22px; font-weight: 600; }
.ch-btn:disabled { opacity: .5; cursor: default; }
.ch-btn.pri { background: var(--accent); border-color: var(--accent); color: var(--bg); }
.ch-day[aria-pressed="true"] { background: var(--accent); border-color: var(--accent); color: var(--bg); }
.ch-day.today:not([aria-pressed="true"]) { border-color: var(--accent); }
.ch-daily[hidden] { display: none; }
.ch-daily p { margin: 0; font-size: 1.05rem; }
.ch-daily .pl { margin-top: 8px; font-weight: 700; }
.ch-daily .label { margin-bottom: 4px; }
.ch-daily button { min-height: 44px; border-radius: 22px; padding: 0 16px; font-weight: 700; margin-top: 8px; color: var(--accent); border-color: var(--accent); background: transparent; }
.ch-kids { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; align-items: start; }
@media (max-width: 600px) { .ch-kids { grid-template-columns: minmax(0, 1fr); } }
.ch-kid { background: var(--surface); --kc-ink: color-mix(in srgb, var(--kc) 50%, var(--fg)); --kc-tint: color-mix(in srgb, var(--kc) 20%, var(--surface));
  border-top: 6px solid var(--kc); display: flex; flex-direction: column; gap: 14px; padding: 18px; }
.ch-task { display: grid; grid-template-columns: 28px minmax(0, 1fr) auto; gap: 12px; align-items: start; padding: 14px 12px; border-radius: 12px; background: var(--kc-tint); min-height: 56px; }
.ch-task input { appearance: none; -webkit-appearance: none; width: 26px; height: 26px; margin: 1px 0 0; border: 2.5px solid var(--kc); border-radius: 8px; background: var(--bg); display: grid; place-content: center; cursor: pointer; }
.ch-task input::after { content: ""; width: 7px; height: 13px; border: solid var(--bg); border-width: 0 3px 3px 0; transform: rotate(45deg) translate(-1px,-1px); opacity: 0; }
.ch-task input:checked { background: var(--kc); }
.ch-task input:checked::after { opacity: 1; }
.ch-task label { cursor: pointer; min-width: 0; }
.ch-task .tag { font: 700 .68rem var(--body); letter-spacing: .07em; text-transform: uppercase; color: var(--kc-ink); }
.ch-task .txt { font-weight: 600; font-size: 1.02rem; overflow-wrap: anywhere; }
.ch-task.done .txt { text-decoration: line-through; opacity: .55; }
.ch-task.none { background: transparent; border: 1px dashed var(--line); }
.ch-task.none .txt { color: var(--muted); font-weight: 500; }
.ch-swapmenu { border: 1.5px solid var(--kc); border-radius: 12px; padding: 10px 12px; display: flex; flex-direction: column; gap: 8px; background: var(--bg); }
.ch-lab { font-size: .8rem; font-weight: 700; color: var(--muted); }
.ch-row { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
.ch-kidbtn, .ch-scope { min-height: 40px; padding: 0 14px; border-radius: 20px; font-weight: 700; }
.ch-kidbtn { border-color: var(--kc); color: var(--kc-ink); }
.ch-kidbtn:disabled { opacity: .45; cursor: default; }
.ch-scope[aria-pressed="true"] { border-color: var(--accent); box-shadow: inset 0 0 0 1px var(--accent); }
.ch-charth { margin: 14px 0 8px; font: 600 1rem var(--display); }
.ch-chart { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 12px; }
.ch-card { border: 1px solid var(--line); border-top: 5px solid var(--kc); border-radius: 12px; padding: 12px 14px; background: var(--bg); }
.ch-cardhead { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; margin-bottom: 6px; }
.ch-cardhead b { font: 700 1.2rem var(--display); }
.ch-cardhead span { font-size: .75rem; color: var(--muted); font-weight: 600; }
.ch-card ul { margin: 0; padding-left: 18px; font-size: .92rem; }
.ch-card li { margin: 3px 0; overflow-wrap: anywhere; }
.ch-card p { margin: 0; }
.ch-when { font-weight: 700; }
.ch-cardhead { align-items: center; }
.ch-cardhead > div { display: flex; flex-direction: column; }
.ch-ring { width: 40px; height: 40px; flex: none; color: var(--fg); }
.ch-dhead { display: flex; justify-content: flex-end; gap: 5px; font: 700 .6rem var(--body); color: var(--muted); margin: 0 0 2px; }
.ch-dhead span { width: 12px; text-align: center; }
.ch-card ul { list-style: none; padding: 0; }
.ch-card li { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin: 0; padding: 4px 0; }
.ch-card li .t { min-width: 0; }
.ch-card li.done .t { color: var(--muted); }
.ch-dots { display: flex; gap: 5px; flex: none; }
.ch-dots i { width: 12px; height: 12px; border-radius: 50%; border: 1.5px solid color-mix(in srgb, var(--kc) 45%, var(--line)); display: block; box-sizing: border-box; }
.ch-dots i.on { background: var(--kc); border-color: var(--kc); }
.ch-dots i.x { border-color: transparent; }
.ch-dots i.miss { border: 1.5px dashed var(--warm, #c2410c); }
.ch-dots i.today { outline: 2px solid var(--fg); outline-offset: 1px; }
.ch-dots.week i { width: 114px; border-radius: 6px; }
.ch-vh { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.ch-card.full { background: color-mix(in srgb, var(--kc) 10%, var(--bg)); }
.ch-task .tag.late { color: var(--warm, #c2410c); }
.ch-done { align-items: center; padding-top: 6px; }
.ch-done.top { padding-top: 0; }
.ch-saved { margin: 6px 0 0; font-weight: 700; color: var(--accent); }
.ch-saved[hidden] { display: none; }
.ch-share { display: flex; flex-direction: column; gap: 10px; border-top: 1px solid var(--line); padding-top: 14px; }
.ch-code { font: 500 .8rem ui-monospace, monospace; width: 100%; padding: 8px 10px; border: 1px solid var(--line); border-radius: 10px; background: var(--bg); color: var(--fg); resize: vertical; word-break: break-all; }
.ch-code[hidden] { display: none; }
.ch-sharemsg { min-height: 1.2em; font-weight: 600; color: var(--accent) !important; }
.ch-stay { display: flex; gap: 8px; align-items: center; font-size: .85rem; font-weight: 600; min-height: 32px; }
.ch-stay input { width: 20px; height: 20px; accent-color: var(--accent); }
.ch-yearly { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 8px; }
.ch-yearly .ch-task { --kc-tint: color-mix(in srgb, var(--accent) 12%, var(--surface)); }
.ch-job { border: 1px solid var(--line); border-left: 5px solid var(--kc); border-radius: 12px; padding: 12px; display: flex; flex-direction: column; gap: 10px; }
.ch-foot { font-size: .8rem; color: var(--muted); margin: 8px 0 0; }
.ch-ed { display: flex; flex-direction: column; gap: 14px; padding: 4px 0 8px; }
.ch-ed input[type="text"], .ch-ed input[type="date"], .ch-ed select { font: 500 .9rem var(--body); min-height: 40px; padding: 0 10px; border: 1px solid var(--line); border-radius: 10px; background: var(--bg); color: var(--fg); width: 100%; }
.ch-ed .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 8px; }
.ch-ed .slot { display: flex; flex-direction: column; gap: 3px; font-size: .75rem; color: var(--muted); }
.ch-ed p { margin: 0; font-size: .8rem; color: var(--muted); }
.ch-ed .title { font-weight: 600; }
.ch-list { display: flex; flex-direction: column; gap: 8px; }
.ch-edit { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.ch-edit input[type="text"] { flex: 1 1 220px; width: auto; }
.ch-edit select { flex: 1 1 100px; min-width: 0; width: auto; max-width: 220px; }
.ch-edit .slot select, .ch-edit .slot input { flex: none; width: 100%; }
.ch-x { min-width: 44px; padding: 0; font-size: 1.3rem; line-height: 1; border-radius: 22px; min-height: 44px; }
.ch-edit.ch-name { flex-wrap: nowrap; }
.ch-edit.ch-name input[type="text"] { flex: 1 1 0; min-width: 0; }
.ch-tools { display: flex; gap: 4px; flex: none; margin-left: auto; }
.ch-mv { font-size: 1.1rem; }
.ch-mv:disabled { opacity: .35; }
#choresRoot { overflow-x: clip; max-width: 100%; }
.tabs { transform: translateZ(0); -webkit-transform: translateZ(0); will-change: transform; }
#chWxBody { display: grid; gap: 18px; }
.ch-pin { position: fixed; inset: 0; z-index: 60; background: rgba(0,0,0,.55); display: grid; place-items: center; padding: 16px; }
.ch-pincard { background: var(--surface); color: var(--fg); border: 1px solid var(--line); border-radius: 18px; padding: 22px; width: min(340px, 100%); display: grid; gap: 14px; }
.ch-pincard h2 { margin: 0; font: 600 1.3rem var(--display); }
.ch-pincard p { margin: 0; }
.ch-pincard input { font: 600 1.6rem var(--body); letter-spacing: .4em; text-align: center; min-height: 52px; border: 1.5px solid var(--line); border-radius: 12px; background: var(--bg); color: var(--fg); width: 100%; }
.ch-pinmsg { min-height: 1.2em; color: var(--warm); font-size: .85rem; font-weight: 600; }
.ch-wxhead h2 { margin: 0; font: 600 1.25rem var(--display); }
.ch-wxtemp { font: 600 4.2rem/1 var(--display); }
.ch-wxsky { font-size: 1rem; color: var(--muted); font-weight: 600; }
.ch-wxrow { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.ch-wxstat { background: var(--bg); border-radius: 14px; padding: 14px 12px; }
.ch-wxstat b { display: block; font: 600 1.4rem var(--display); }
.ch-wxstat span { font: 600 .7rem var(--body); color: var(--muted); text-transform: uppercase; letter-spacing: .05em; }
.ch-wxwear { border-left: 5px solid var(--accent); background: var(--bg); border-radius: 14px; padding: 16px 18px; }
.ch-wxwear b { font: 600 1.05rem var(--display); }
.ch-wxwear ul { margin: 6px 0 0; padding-left: 18px; }
.ch-wxwear li { margin: 3px 0; }
`;
    document.head.append(s);
  }

  // Four views, like tabs: Today (each person's list), Chart (who has which job, the yearly list and the editor),
  // Fun (joke, riddle and fun fact) and Weather (what to wear). In the Android Chores app they sit in a bottom bar;
  // on the website, where Sunnyloha's own tabs are at the bottom, they're a bar at the top of the Chores tab.
  const PANES = [
    ["today", "Today", '<path d="M9 6h11M9 12h11M9 18h11M3.5 6l1.2 1.2L7 4.8M3.5 12l1.2 1.2L7 10.8M3.5 18l1.2 1.2L7 16.8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'],
    ["chart", "Chart", '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5v-13ZM4 10h16M10 10v10M15 10v10" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>'],
    ["fun", "Fun", '<path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM8.5 14.5s1.2 1.8 3.5 1.8 3.5-1.8 3.5-1.8M9 9.5h.01M15 9.5h.01" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'],
    ["weather", "Weather", '<path d="M7 17.5h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.1 11 3.25 3.25 0 0 0 7 17.5Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>']];
  const isChoresApp = () => typeof CHORES_APP !== "undefined" && CHORES_APP;
  function svg(paths, cls) { const e = document.createElementNS("http://www.w3.org/2000/svg", "svg"); e.setAttribute("viewBox", "0 0 24 24"); e.setAttribute("aria-hidden", "true"); if (cls) e.setAttribute("class", cls); e.innerHTML = paths; return e; }
  const ICON_PREV = '<path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>';
  const ICON_NEXT = '<path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>';
  const ICON_SWAP = '<path d="M7 7h12l-3-3M17 17H5l3 3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>';
  const ICON_GEAR = '<path d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>';
  let pane = "today";
  // Which person's list Today shows on this device ("all" or a person's number), so a kid's phone can stay on their own list.
  const WHO_KEY = "lw.chores.who";
  let who = (() => { try { const v = localStorage.getItem(WHO_KEY); return v === null ? "all" : v; } catch (e) { return "all"; } })();
  function setWho(v) { who = v; try { localStorage.setItem(WHO_KEY, v); } catch (e) { /* private mode: just this visit */ } renderBoard(); }
  function showPane(name, focus) {
    pane = name;
    PANES.forEach(([id]) => { q("chPane-" + id).hidden = id !== name; });
    q("chPanes").querySelectorAll("button[data-pane]").forEach((b) => b.setAttribute("aria-current", b.dataset.pane === name ? "page" : "false"));
    if (name === "weather") renderWeather();
    if (name === "fun") renderDaily();
    window.scrollTo(0, 0);
    if (focus) { const hd = q("chPane-" + name).querySelector("h2"); if (hd) { hd.tabIndex = -1; hd.focus({ preventScroll: true }); } }
  }
  function build() {
    addStyles();
    const app = isChoresApp();
    if (app) document.body.classList.add("ch-app");
    const nav = h("nav", { class: app ? "tabs ch-tabs" : "ch-seg", id: "chPanes", "aria-label": "Chores sections" },
      PANES.map(([id, label, icon]) => h("button", { type: "button", "data-pane": id, "aria-current": id === pane ? "page" : "false", onclick: () => showPane(id, true) }, svg(icon), h("span", null, label))));
    root().append(
      h("div", { class: "ch" },
        app ? null : nav,
        // Today
        h("div", { class: "ch-pane", id: "chPane-today" },
          h("div", { class: "ch-top" },
            h("div", { class: "ch-title" },
              h("h2", { id: "chDate" }),
              h("div", { class: "ch-sub", id: "chSub" })),
            h("button", { class: "ch-btn pri", id: "chToday", type: "button" }, "Today"),
            app ? h("button", { class: "ch-icon", id: "chLook", type: "button", "aria-label": "Settings and look" }, svg(ICON_GEAR)) : null),
          h("div", { class: "ch-strip" },
            h("button", { class: "ch-icon", id: "chPrev", type: "button", "aria-label": "Previous week" }, svg(ICON_PREV)),
            h("div", { class: "ch-days", id: "chDays", role: "group", "aria-label": "Day of the week" }),
            h("button", { class: "ch-icon", id: "chNext", type: "button", "aria-label": "Next week" }, svg(ICON_NEXT))),
          h("div", { class: "ch-who", id: "chWho", role: "group", "aria-label": "Whose chores to show" }),
          h("div", { class: "ch-kids", id: "chKids" })),
        // Chart
        h("div", { class: "ch-pane", id: "chPane-chart", hidden: true },
          h("section", { class: "panel" },
            h("div", { class: "ch-charttop" }, h("h2", { class: "ch-h" }, "The chart"),
              h("button", { class: "ch-btn pri", id: "chEditBtn", type: "button" }, "Edit the chart")),
            h("p", { class: "ch-saved", id: "chSaved", role: "status", hidden: true }, "Saved and locked."),
            h("div", { class: "ch-det", id: "chEditor", hidden: true }, h("div", { class: "ch-ed", id: "chEd" })),
            h("div", { id: "chChart" })),
          h("p", { class: "ch-foot" }, "Chores are saved on this device only. To put the same chart on another phone or iPad, use Copy chart in Edit the chart.")),
        // Fun
        h("div", { class: "ch-pane", id: "chPane-fun", hidden: true },
          h("h2", { class: "ch-h" }, "Just for fun"),
          h("div", { class: "ch-daily", id: "chDaily", "aria-label": "Joke, riddle and fun fact of the day" })),
        // Weather
        h("div", { class: "ch-pane", id: "chPane-weather", hidden: true },
          h("section", { class: "panel ch-wx" },
            h("h2", { class: "ch-h", id: "chWxTitle" }, "Weather"),
            h("div", { id: "chWxBody" }),
            app ? null : h("button", { class: "ch-btn", id: "chWxFull", type: "button" }, "See the full forecast")))),
      app ? nav : null);
    const openEditor = () => {
      const go = () => { q("chEditor").hidden = false; q("chEditBtn").hidden = true; q("chChart").hidden = true; renderEditor(); window.scrollTo(0, 0); };
      if (isUnlocked()) { unlock(); go(); } else requirePin(go, "Enter the PIN to change the chart.");
    };
    q("chEditBtn").onclick = openEditor;
    q("chPrev").onclick = () => { view = addDays(view, -7); followToday = false; renderBoard(); };
    q("chNext").onclick = () => { view = addDays(view, 7); followToday = false; renderBoard(); };
    q("chToday").onclick = () => { view = noon(new Date()); followToday = true; renderBoard(); };
    if (q("chLook")) q("chLook").onclick = () => { const b = document.getElementById("lookBtn"); if (b) b.click(); };
    if (q("chWxFull")) q("chWxFull").onclick = () => { const b = document.querySelector('#tabs [data-tab="weather"]'); if (b) b.click(); };
    built = true;
  }

  // ---------- joke and fun fact ----------
  function renderDaily() {
    const day = dayNum(new Date(Date.now() - 6 * 36e5));      // they change at 6 AM
    const [setup, punch] = JOKES[day % JOKES.length], fact = FACTS[(day + 17) % FACTS.length], [rq, ra] = RIDDLES[(day + 31) % RIDDLES.length];
    const pk = day + "|" + setup, open = punchOpen === pk, rk = day + "|" + rq, ropen = riddleOpen === rk;
    const box = q("chDaily");
    box.replaceChildren(
      h("section", { class: "panel" }, h("h3", { class: "label" }, "Joke of the day"), h("p", null, setup),
        open ? h("p", { class: "pl" }, punch) : h("button", { type: "button", onclick: () => { punchOpen = pk; renderDaily(); } }, "Show the punchline")),
      h("section", { class: "panel" }, h("h3", { class: "label" }, "Riddle of the day"), h("p", null, rq),
        ropen ? h("p", { class: "pl" }, ra) : h("button", { type: "button", onclick: () => { riddleOpen = rk; renderDaily(); } }, "Show the answer")),
      h("section", { class: "panel" }, h("h3", { class: "label" }, "Fun fact"), h("p", null, fact)));
  }

  // ---------- swap ----------
  function setOverride(key, kid) {
    if (kid === null) delete ovr[key]; else ovr[key] = kid;
    save(); renderBoard();
  }
  function toggleSwap(id) {
    if (!isUnlocked() && !(swap && swap.id === id)) { requirePin(() => toggleSwap(id), "Enter the PIN to swap a chore."); return; }
    swap = (swap && swap.id === id) ? null : { id, scope: null };
    renderBoard();
  }
  function swapMenu(t, cur) {
    const { g, it } = t, on = t.due || view;   // a late one-day chore is swapped for its own day
    const scopes = g === "month" ? [["m", "This month"]] : it.when === "w" ? [["w", "This week"]]
      : it.when === "d" ? [["d", "Just today"], ["w", "All week"]] : [["d", "This " + DAYS[Number(it.when)]]];
    if (!scopes.some((s) => s[0] === swap.scope)) swap.scope = scopes[0][0];
    const applied = itemScopes(g, it).map((s) => perKey(s, on) + ":" + it.id).filter((k) => okKid(ovr[k]));
    return h("div", { class: "ch-swapmenu" },
      h("div", { class: "ch-lab" }, "Give “" + it.t + "” to"),
      h("div", { class: "ch-row" }, cfg.order.map((k) => [cfg.kids[k], k]).map(([nm, k]) => h("button", { class: "ch-kidbtn", type: "button", style: "--kc:" + KID_COLORS[k % 8] + ";--kc-ink:color-mix(in srgb," + KID_COLORS[k % 8] + " 50%,var(--fg))",
        "aria-pressed": k === cur ? "true" : "false", disabled: k === cur,
        onclick: () => { const key = perKey(swap.scope, on) + ":" + it.id; swap = null; setOverride(key, k); } }, nm))),
      scopes.length > 1
        ? h("div", { class: "ch-row" }, h("span", { class: "ch-lab" }, "For"), scopes.map(([s, l]) => h("button", { class: "ch-scope", type: "button", "aria-pressed": swap.scope === s ? "true" : "false", onclick: () => { swap.scope = s; renderBoard(); } }, l)))
        : h("div", { class: "ch-lab" }, "For " + scopes[0][1].toLowerCase()),
      h("div", { class: "ch-row" },
        applied.length ? h("button", { class: "ch-scope", type: "button", onclick: () => { swap = null; applied.forEach((k) => { delete ovr[k]; }); save(); renderBoard(); } }, "Back to normal") : null,
        h("button", { class: "ch-scope", type: "button", onclick: () => { swap = null; renderBoard(); } }, "Cancel")));
  }
  function taskRow(t, k) {
    const on = !!checks[t.key], id = "chk-" + t.key.replace(/[^\w-]/g, "_");
    const swapped = itemHolder(t.g, t.j, t.it, t.due || view) !== jobHolder(t.g, t.j, t.due || view);
    const open = !!(swap && swap.id === t.it.id);
    const row = h("div", { class: "ch-task" + (on ? " done" : "") },
      h("input", { type: "checkbox", id, checked: on, onchange: (e) => { if (e.target.checked) checks[t.key] = ymd(view); else delete checks[t.key]; save(); renderBoard(); } }),
      h("label", { for: id }, h("div", { class: "tag" + (t.late ? " late" : "") }, t.tag + (swapped ? " · swapped" : "")), h("div", { class: "txt" }, t.it.t)),
      h("button", { class: "ch-swapbtn", type: "button", "aria-expanded": open ? "true" : "false", "aria-label": "Swap " + t.it.t + " to someone else", title: "Swap", onclick: () => toggleSwap(t.it.id) }, svg(ICON_SWAP)));
    return open ? [row, swapMenu(t, k)] : [row];
  }

  // ---------- board ----------
  const kidInk = (k) => "color:color-mix(in srgb," + KID_COLORS[k % 8] + " 50%,var(--fg))";
  const whenLabel = (g, it) => g !== "week" ? "" : it.when === "d" ? "Daily" : it.when === "w" ? "Weekly" : DAYS[Number(it.when)];
  // One card per job, like a column on the paper chart: whose name is on it now, and its chores.
  // Progress on the chart. Weekly jobs: seven day dots per chore (filled when done, dashed orange when the day went by
  // without it, a ring on today); a chore for one day has one dot on its day, and a once-a-week chore has a bar across
  // the week. Monthly jobs: one dot per chore. Each card has a ring with how much of the week (or month) is done.
  function itemDots(g, it, date) {
    const today = noon(new Date()), tk = ymd(today), dots = [];
    if (g === "month") { const on = !!checks[checkKey(g, it, date)]; return { dots: [on ? "on" : ""], done: on ? 1 : 0, total: 1, kind: "one" }; }
    const mon = monday(date);
    if (it.when === "w") { const on = !!checks[checkKey(g, it, mon)]; return { dots: [on ? "on" : ymd(addDays(mon, 6)) < tk ? "miss" : ""], done: on ? 1 : 0, total: 1, kind: "week" }; }
    let done = 0, total = 0;
    for (let i = 0; i < 7; i++) {
      const d = addDays(mon, i), dk = ymd(d);
      if (it.when !== "d" && Number(it.when) !== i) { dots.push("x"); continue; }
      const on = !!checks[checkKey(g, it, d)];
      total++; if (on) done++;
      dots.push((on ? "on" : dk < tk ? "miss" : "") + (dk === tk ? " today" : ""));
    }
    return { dots, done, total, kind: "days" };
  }
  function progressRing(frac, k) {
    const r = 15, C = 2 * Math.PI * r, pct = Math.round(frac * 100);
    const e = svg('<circle cx="20" cy="20" r="' + r + '" fill="none" stroke="var(--line)" stroke-width="4.5"/>' +
      (frac > 0 ? '<circle cx="20" cy="20" r="' + r + '" fill="none" stroke="' + KID_COLORS[k % 8] + '" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="' + (C * frac).toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(-90 20 20)"/>' : "") +
      (pct === 100 ? '<path d="M13.5 20.5l4 4 9-9" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'
        : '<text x="20" y="24" text-anchor="middle" font-size="10.5" font-weight="800" fill="currentColor">' + pct + '%</text>'), "ch-ring");
    e.setAttribute("viewBox", "0 0 40 40"); e.setAttribute("role", "img"); e.removeAttribute("aria-hidden"); e.setAttribute("aria-label", pct + "% done");
    return e;
  }
  function chartCards(g, date) {
    return cfg[g].jobs.map((job, j) => {
      const k = jobHolder(g, j, date), items = job.items.filter((x) => x.t);
      const rows = items.map((it) => ({ it, p: itemDots(g, it, date) }));
      const done = rows.reduce((a, r) => a + r.p.done, 0), total = rows.reduce((a, r) => a + r.p.total, 0);
      const dotEl = (c, label) => h("i", { class: c, title: label });
      return h("div", { class: "ch-card" + (total && done === total ? " full" : ""), style: "--kc:" + (k >= 0 ? KID_COLORS[k % 8] : "var(--line)") },
        h("div", { class: "ch-cardhead" },
          h("div", null, h("b", { style: k >= 0 ? kidInk(k) : "" }, k >= 0 ? cfg.kids[k] : "Nobody"), h("span", null, jobName(g, j) + (isPinned(g, j) ? " · every " + g : ""))),
          total && k >= 0 ? progressRing(done / total, k) : null),
        g === "week" && items.length ? h("div", { class: "ch-dhead", "aria-hidden": "true" }, ...DOW.map((d) => h("span", null, d.slice(0, 1)))) : null,
        items.length ? h("ul", null, rows.map(({ it, p }) => {
          const who = itemHolder(g, j, it, date, true);
          const lab = whenLabel(g, it) + (p.total ? ": " + p.done + " of " + p.total + " done" : "");
          return h("li", { class: p.total && p.done === p.total ? "done" : "" },
            h("span", { class: "t" }, it.t, who !== k && who >= 0 ? h("span", { class: "ch-sub" }, " → " + cfg.kids[who]) : null,
              h("span", { class: "ch-vh" }, " (" + lab + ")")),
            h("span", { class: "ch-dots " + p.kind, "aria-hidden": "true" },
              p.kind === "days" ? p.dots.map((c, i) => dotEl(c, DAYS[i])) : dotEl(p.dots[0], p.kind === "week" ? "Once this week" : "This month")));
        })) : h("p", { class: "ch-sub" }, "No chores yet"));
    });
  }
  function sitting(g, date) {
    const out = cfg.kids.filter((_, k) => jobOf(g, k, date) < 0);
    return out.length && cfg[g].jobs.length ? h("p", { class: "ch-foot" }, "Sitting out: " + out.join(", ") + ".") : null;
  }
  // Yearly chores: one shared list for the year, not assigned to anyone. Anyone can tick one off; it starts fresh each January.
  function yearlyList(date) {
    const items = cfg.yearly.filter((x) => x.t);
    if (!items.length) return [];
    const yr = date.getFullYear(), key = (it) => "y:" + yr + ":" + it.id, done = items.filter((it) => checks[key(it)]).length;
    return [h("h3", { class: "ch-charth" }, "Sometime in " + yr + " · " + done + " of " + items.length + " done"),
      h("div", { class: "ch-yearly" }, items.map((it) => {
        const k = key(it), id = "chk-" + k.replace(/[^\w-]/g, "_"), on = !!checks[k];
        return h("div", { class: "ch-task" + (on ? " done" : ""), style: "--kc:var(--accent)" },
          h("input", { type: "checkbox", id, checked: on, onchange: (e) => { if (e.target.checked) checks[k] = true; else delete checks[k]; save(); renderBoard(); } }),
          h("label", { for: id }, h("div", { class: "txt" }, it.t)), h("span"));
      }))];
  }
  function progress(done, total, k) {
    return h("div", { class: "ch-bar", role: "progressbar", "aria-label": cfg.kids[k] + " progress", "aria-valuemin": "0", "aria-valuemax": String(total || 0), "aria-valuenow": String(done) },
      h("span", { style: "width:" + (total ? Math.round(100 * done / total) : 0) + "%" }));
  }
  function renderBoard() {
    const mon = monday(view), today = new Date(), vk = ymd(view), isToday = ymd(today) === vk;
    q("chDate").textContent = isToday ? "Today" : DAYS[mod(view.getDay() + 6, 7)];
    q("chSub").textContent = (isToday ? DAYS[mod(view.getDay() + 6, 7)] + ", " : "") + MONTHS[view.getMonth()] + " " + view.getDate() + (view.getFullYear() !== today.getFullYear() ? ", " + view.getFullYear() : "");
    q("chToday").hidden = isToday;
    q("chDays").replaceChildren(...DOW.map((nm, i) => {
      const d = addDays(mon, i), on = ymd(d) === vk;
      return h("button", { class: "ch-day" + (ymd(d) === ymd(today) ? " today" : ""), type: "button", "aria-pressed": on ? "true" : "false",
        "aria-label": DAYS[i] + ", " + MON[d.getMonth()] + " " + d.getDate(),
        onclick: () => { view = d; followToday = ymd(d) === ymd(new Date()); renderBoard(); } }, h("small", null, nm.slice(0, 1)), h("b", null, String(d.getDate())));
    }));
    // Person picker: everyone, or one person's list (remembered on this device).
    const stats = cfg.kids.map((_, k) => { const tk = tasksFor(k, view); return { tk, done: tk.filter((x) => checks[x.key]).length }; });
    if (who !== "all" && !(Number(who) >= 0 && Number(who) < cfg.kids.length)) who = "all";
    const chip = (v, label, k) => h("button", { type: "button", class: "ch-chip", "aria-pressed": who === v ? "true" : "false", onclick: () => setWho(v),
      style: k >= 0 ? "--kc:" + KID_COLORS[k % 8] : "" },
      k >= 0 ? h("i", { "aria-hidden": "true" }) : null, label,
      k >= 0 ? h("small", null, stats[k].tk.length ? (stats[k].done === stats[k].tk.length ? "✓" : stats[k].done + "/" + stats[k].tk.length) : "–") : null);
    const row = q("chWho");
    row.replaceChildren(chip("all", "Everyone", -1), ...cfg.order.map((k) => chip(String(k), cfg.kids[k], k)));
    // Keep the chosen person in sight when the row of names is wider than the screen.
    const sel = row.querySelector('[aria-pressed="true"]');
    if (sel && row.scrollWidth > row.clientWidth) requestAnimationFrame(() => { row.scrollLeft = sel.offsetLeft - row.offsetLeft - (row.clientWidth - sel.offsetWidth) / 2; });
    const shown = who === "all" ? cfg.order : [Number(who)];
    q("chKids").classList.toggle("one", who !== "all");
    q("chKids").replaceChildren(...shown.map((k) => {
      const name = cfg.kids[k], { tk: tasks, done } = stats[k], j = jobOf("week", k, view);
      const all = tasks.length && done === tasks.length;
      return h("section", { class: "panel ch-kid" + (all ? " alldone" : ""), style: "--kc:" + KID_COLORS[k % 8] },
        h("div", { class: "ch-kidhead" },
          h("h3", null, name),
          h("span", { class: "ch-count" }, tasks.length ? (all ? "All done!" : done + " of " + tasks.length) : "Nothing today")),
        cfg.week.jobs.length ? h("div", { class: "ch-sub" }, j >= 0 ? jobName("week", j) + (isPinned("week", j) ? " every week" : " this week") : "No weekly job this week") : null,
        tasks.length ? progress(done, tasks.length, k) : null,
        tasks.length ? tasks.flatMap((x) => taskRow(x, k)) : h("div", { class: "ch-task none" }, h("span"), h("div", null, h("div", { class: "txt" }, "Nothing today"))));
    }));
    const sec = (g, title) => cfg[g].jobs.length ? [h("h3", { class: "ch-charth" }, title), h("div", { class: "ch-chart" }, chartCards(g, view)), sitting(g, view)] : [];
    q("chChart").replaceChildren(
      ...[...sec("week", "This week"), ...sec("month", MONTHS[view.getMonth()])].filter(Boolean), ...yearlyList(view),
      h("p", { class: "ch-foot" }, "Each week every name moves one job to the right, and the last job wraps back to the first. Monthly jobs move the same way each month. Jobs marked “every week” stay with one person and are skipped. A parent can change who has a job in “Edit the chart”."));
    if (pane === "weather") renderWeather();
  }

  // ---------- editor ----------
  const redraw = () => { save(); renderBoard(); renderEditor(); };
  function itemRow(g, job, it, pos) {
    return h("div", { class: "ch-edit" },
      h("input", { type: "text", value: it.t, maxlength: "80", placeholder: "Describe the chore", "aria-label": "Chore " + (pos + 1), "data-id": it.id,
        onchange: (e) => { it.t = e.target.value.trim(); redraw(); } }),
      g === "week" ? (() => {
        const sel = h("select", { "aria-label": "When " + (it.t || "this chore") + " is done", onchange: (e) => { it.when = e.target.value; redraw(); } }, WHEN.map(([v, l]) => h("option", { value: v }, l)));
        sel.value = it.when; return sel;
      })() : null,
      h("span", { class: "ch-tools" }, ...moveBtns(job.items, pos),
        h("button", { class: "ch-x", type: "button", "aria-label": "Remove " + (it.t || "this chore"), onclick: () => { job.items.splice(pos, 1); redraw(); } }, "×")));
  }
  // Up and down arrows that move a chore within its list. The kids' lists follow this order (monthly chores come last).
  function moveBtns(list, pos, label) {
    const it = list[pos], name = label || it.t || "this chore", mid = typeof it === "object" ? it.id : "p" + it;
    const mv = (d) => () => { list.splice(pos, 1); list.splice(pos + d, 0, it); lastMoved = [mid, d]; redraw(); };
    return [
      h("button", { class: "ch-x ch-mv", type: "button", "data-mv": mid + ":-1", disabled: pos === 0, "aria-label": "Move " + name + " up", onclick: mv(-1) }, "↑"),
      h("button", { class: "ch-x ch-mv", type: "button", "data-mv": mid + ":1", disabled: pos === list.length - 1, "aria-label": "Move " + name + " down", onclick: mv(1) }, "↓")];
  }
  function jobEditor(g, unit, j, now) {
    const job = cfg[g].jobs[j], cur = jobHolder(g, j, now), pinned = isPinned(g, j);
    const pinnedElsewhere = (k) => cfg[g].jobs.findIndex((x, i) => i !== j && x.pin === k);
    const who = h("select", { "aria-label": "Who has " + jobName(g, j) + (pinned ? " every " : " this ") + unit,
      onchange: (e) => {
        if (e.target.value === "") return;
        const k = Number(e.target.value);
        if (pinned) restructure(g, (keep) => { const old = job.pin; job.pin = k; keep[old] = keep[k]; keep[k] = null; });
        else setHolder(g, j, k, now);
        redraw();
      } },
      cur < 0 ? h("option", { value: "" }, "Nobody") : null,
      cfg.order.map((k) => {
        const nm = cfg.kids[k], pe = pinnedElsewhere(k), o = jobOf(g, k, now);
        if (pe >= 0) return h("option", { value: String(k), disabled: true }, nm + " (stays on " + jobName(g, pe) + ")");
        return h("option", { value: String(k) }, nm + (k === cur ? "" : pinned ? "" : o >= 0 ? " (trade with " + jobName(g, o) + ")" : " (sitting out)"));
      }));
    who.value = cur < 0 ? "" : String(cur);
    const stay = h("label", { class: "ch-stay" },
      h("input", { type: "checkbox", checked: pinned, disabled: cur < 0,
        onchange: (e) => { const on = e.target.checked; restructure(g, () => { job.pin = on ? cur : null; }); redraw(); } }),
      " Stays with " + (cur >= 0 ? cfg.kids[cur] : "them") + " every " + unit + " (doesn't rotate)");
    return h("div", { class: "ch-job", style: "--kc:" + (cur >= 0 ? KID_COLORS[cur % 8] : "var(--line)") },
      h("div", { class: "ch-edit" },
        h("label", { class: "slot", style: "flex:1 1 160px" }, "Job name", h("input", { type: "text", value: job.name, maxlength: "30", placeholder: jobName(g, j), onchange: (e) => { job.name = e.target.value.trim(); redraw(); } })),
        h("label", { class: "slot", style: "flex:1 1 200px" }, pinned ? "Every " + unit : "This " + unit, who)),
      stay,
      h("div", { class: "ch-list" }, job.items.map((it, pos) => itemRow(g, job, it, pos))),
      h("div", { class: "ch-row" }, h("button", { class: "ch-btn", type: "button", onclick: () => { const id = newId(); job.items.push(g === "week" ? { id, t: "", when: "d" } : { id, t: "" }); lastAdded = id; redraw(); } }, "Add a chore"),
        h("button", { class: "ch-btn", type: "button",
          onclick: () => { if (!confirm("Remove " + jobName(g, j) + " and its chores?")) return; restructure(g, () => { cfg[g].jobs.splice(j, 1); }); redraw(); } }, "Remove " + jobName(g, j))));
  }
  // ---------- copy the chart to another device ----------
  // Each device keeps its own chart, so this turns the setup (names, jobs, chores, who has what) into a code you can
  // send to another device and paste there. Checkmarks and swaps stay with each device.
  const CODE_TAG = "CHORES1:";
  function chartCode() {
    const json = JSON.stringify({ cfg });
    return CODE_TAG + btoa(String.fromCharCode(...new TextEncoder().encode(json)));
  }
  function readCode(text) {
    const m = String(text || "").replace(/\s+/g, "").match(/CHORES1:([A-Za-z0-9+/=]+)/);
    if (!m) return null;
    try {
      const data = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1]), (c) => c.charCodeAt(0))));
      return data && data.cfg && data.cfg.v === 2 && Array.isArray(data.cfg.kids) ? data.cfg : null;
    } catch (e) { return null; }
  }
  async function copyText(text, area) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* fall back below */ }
    area.hidden = false; area.value = text; area.focus(); area.select();
    try { return document.execCommand("copy"); } catch (e) { return false; }
  }
  let shareNote = "";
  function shareBox() {
    const msg = h("p", { class: "ch-sharemsg", role: "status" }, shareNote);
    shareNote = "";
    const out = h("textarea", { class: "ch-code", readonly: true, rows: "3", hidden: true, "aria-label": "Chart code" });
    const inp = h("textarea", { class: "ch-code", rows: "3", placeholder: "Paste a chart code here", "aria-label": "Paste a chart code" });
    return h("div", { class: "ch-share" },
      h("div", { class: "title ch-sub", style: "margin-bottom:2px" }, "Copy this chart to another device"),
      h("p", { style: "margin-bottom:8px" }, "Each phone and iPad keeps its own chart. Tap Copy chart, send the code to yourself (a text or email works), then on the other device open Edit the chart, paste it below and tap Use this chart. Names, jobs, chores and who has what come across; checkmarks stay on each device."),
      h("div", { class: "ch-row" },
        h("button", { class: "ch-btn pri", type: "button", onclick: async () => {
          const code = chartCode();
          if (await copyText(code, out)) msg.textContent = "Copied. Paste it on the other device.";
          else { out.hidden = false; out.value = code; out.select(); msg.textContent = "Select the code above and copy it."; }
        } }, "Copy chart"),
        navigator.share ? h("button", { class: "ch-btn", type: "button", onclick: () => { navigator.share({ title: "Chore chart", text: chartCode() }).catch(() => {}); } }, "Share…") : null),
      out, inp,
      h("div", { class: "ch-row" },
        h("button", { class: "ch-btn", type: "button", onclick: () => {
          const c = readCode(inp.value);
          if (!c) { msg.textContent = "That doesn't look like a chart code. Copy the whole code, starting with CHORES1:"; return; }
          if (!confirm("Replace this device's chart with the pasted one? Checkmarks for chores that are on both stay.")) return;
          cfg = normalize(c); ovr = {}; swap = null;
          shareNote = "Done. This device now has the same chart."; redraw();
        } }, "Use this chart")),
      msg);
  }

  function renderEditor() {
    const ed = q("chEd"), N = n(), now = new Date();
    const kidsRow = h("div", null, h("div", { class: "title ch-sub", style: "margin-bottom:6px" }, "Names"),
      h("p", { style: "margin-bottom:8px" }, "Use the arrows to change the order people are listed in. Everyone keeps their chores."),
      h("div", { class: "ch-list" }, cfg.order.map((k, pos) => h("div", { class: "ch-edit ch-name" },
        h("input", { type: "text", value: cfg.kids[k], maxlength: "24", "aria-label": "Name " + (pos + 1), onchange: (e) => { cfg.kids[k] = e.target.value.trim() || "Kid " + (k + 1); redraw(); } }),
        h("span", { class: "ch-tools" }, ...moveBtns(cfg.order, pos, cfg.kids[k]))))),
      h("div", { class: "ch-row", style: "margin-top:8px" },
        h("button", { class: "ch-btn", type: "button", disabled: N >= 8, onclick: () => { restructure(null, () => { cfg.kids.push("Kid " + (N + 1)); cfg.order.push(N); }); redraw(); } }, "Add a person"),
        h("button", { class: "ch-btn", type: "button", disabled: N <= 2, onclick: () => { if (!confirm("Remove " + cfg.kids[N - 1] + "?")) return; restructure(null, () => { cfg.kids.pop(); cfg.order = cfg.order.filter((k) => k !== N - 1); }); redraw(); } }, "Remove " + cfg.kids[N - 1])));
    const groups = GROUPS.map(([g, title, unit]) =>
      h("div", null, h("div", { class: "title ch-sub", style: "margin-bottom:2px" }, title),
        h("p", { style: "margin-bottom:8px" }, "Each " + unit + " every name moves one job to the right. Pick who has each job this " + unit + " and the rest follows; picking someone trades places with whoever had it. Tick “Stays with” to keep a job with one person: that job and that person are skipped when the names move." +
          (g === "week" ? " A chore can be every day, on one day of the week, or once that week." : "")),
        h("div", { class: "ch-list" }, cfg[g].jobs.map((_, j) => jobEditor(g, unit, j, now))),
        h("div", { class: "ch-row", style: "margin-top:8px" },
          h("button", { class: "ch-btn", type: "button", disabled: cfg[g].jobs.length >= 12, onclick: () => { const id = newId(); restructure(g, () => { cfg[g].jobs.push({ id: newId(), name: "", pin: null, items: [g === "week" ? { id, t: "", when: "d" } : { id, t: "" }] }); }); lastAdded = id; redraw(); } }, "Add a " + unit + "ly job"))));
    const yearly = h("div", null, h("div", { class: "title ch-sub", style: "margin-bottom:2px" }, "Yearly chores"),
      h("p", { style: "margin-bottom:8px" }, "Things to get done sometime during the year. They aren't assigned to anyone: tick them off on the chart as they get done, and the list starts fresh each January."),
      h("div", { class: "ch-list" }, cfg.yearly.map((it, pos) => h("div", { class: "ch-edit" },
        h("input", { type: "text", value: it.t, maxlength: "80", placeholder: "Describe the chore", "aria-label": "Yearly chore " + (pos + 1), "data-id": it.id, onchange: (e) => { it.t = e.target.value.trim(); redraw(); } }),
        h("span", { class: "ch-tools" }, ...moveBtns(cfg.yearly, pos),
          h("button", { class: "ch-x", type: "button", "aria-label": "Remove " + (it.t || "this chore"), onclick: () => { cfg.yearly.splice(pos, 1); redraw(); } }, "×"))))),
      h("div", { class: "ch-row", style: "margin-top:8px" },
        h("button", { class: "ch-btn", type: "button", disabled: cfg.yearly.length >= 40, onclick: () => { const id = newId(); cfg.yearly.push({ id, t: "" }); lastAdded = id; redraw(); } }, "Add a yearly chore")));
    // Every change saves as soon as you leave a field; this button just makes it feel finished: it saves whatever field
    // is still being typed in, closes the editor, locks it again and shows the chart.
    const doneBtn = (top) => h("div", { class: "ch-row ch-done" + (top ? " top" : "") },
      // pointerdown, not just click: leaving a text field redraws the editor, which would swallow the click.
      h("button", { class: "ch-btn pri", type: "button", onpointerdown: (e) => { e.preventDefault(); saveAndLock(); }, onclick: saveAndLock }, "Save and lock"),
      h("span", { class: "ch-sub" }, "Changes save as you go."));
    ed.replaceChildren(doneBtn(true), kidsRow, ...groups, yearly, shareBox(), doneBtn(false));
    if (lastMoved) {
      // Keep focus on the arrow that was used, or the other one once the chore reaches the top or bottom.
      const [id, d] = lastMoved, b = (x) => ed.querySelector('button[data-mv="' + id + ":" + x + '"]'), el = b(d);
      (el && !el.disabled ? el : b(-d))?.focus(); lastMoved = null;
    }
    if (lastAdded) { const el = ed.querySelector('input[data-id="' + lastAdded + '"]'); if (el) el.focus(); lastAdded = null; }
  }

  // ---------- weather drawer: what to wear, from the live forecast ----------
  function wearAdvice(loF, hiF, pop) {
    const out = [];
    if (loF != null) {
      if (loF <= 40) out.push("A warm coat, hat and gloves for the morning.");
      else if (loF <= 55) out.push("A jacket or hoodie for the morning.");
      else if (loF <= 65) out.push("A long-sleeve shirt or light sweater.");
      else out.push("Short sleeves are fine.");
    }
    if (loF != null && hiF != null && hiF - loF >= 15 && loF <= 65) out.push("Wear layers: it warms up about " + Math.round(hiF - loF) + " degrees by afternoon.");
    if (hiF != null && hiF >= 80) out.push("Pack a water bottle and sunscreen.");
    if (pop >= 40) out.push("Bring a rain jacket or umbrella.");
    else if (pop >= 20) out.push("Maybe pack a small umbrella.");
    return out;
  }
  function renderWeather() {
    const body = q("chWxBody"), key = ymd(view), isToday = key === ymd(new Date());
    q("chWxTitle").textContent = "What to wear " + (isToday ? "today" : "on " + DAYS[mod(view.getDay() + 6, 7)]);
    const d = typeof lastData !== "undefined" ? lastData : null;
    if (!d) { body.replaceChildren(h("p", { class: "ch-sub" }, isChoresApp() ? "Loading the forecast. If this stays empty, check that Chores is allowed to use your location in your phone's settings." : "Loading the forecast. If this stays empty, open the Weather tab and allow your location.")); return; }
    const day = (d.days || []).find((x) => x.key === key);
    if (!day) { body.replaceChildren(h("p", { class: "ch-sub" }, "The forecast only covers the next seven days.")); return; }
    const c = d.current || {}, pop = day.pop || 0;
    const big = isToday && c.tempC != null ? c.tempC : day.hiC;
    const sky = isToday ? c.desc : day.desc;
    const feels = isToday && c.feelsC != null && Math.round(c.feelsC) !== Math.round(c.tempC) ? " · feels like " + t(c.feelsC) : "";
    const stat = (v, l) => h("div", { class: "ch-wxstat" }, h("b", null, v), h("span", null, l));
    const tips = wearAdvice(day.loC != null ? cToF(day.loC) : null, day.hiC != null ? cToF(day.hiC) : null, pop);
    body.replaceChildren(
      h("div", null, h("div", { class: "ch-wxtemp" }, t(big)), h("div", { class: "ch-wxsky" }, (isToday ? "Right now" : "High") + (sky ? " · " + sky : "") + feels)),
      h("div", { class: "ch-wxrow" }, (day.hiC != null ? stat(t(day.hiC), "High") : stat(c.feelsC != null ? t(c.feelsC) : "\u2013", "Feels like")), stat(t(day.loC), "Low"), stat(pop + "%", "Rain")),
      h("div", { class: "ch-wxwear" }, h("b", null, "What to wear"), h("ul", null, tips.length ? tips.map((x) => h("li", null, x)) : h("li", null, "No forecast numbers yet."))),
      h("p", { class: "ch-sub" }, "Updated " + (d.fetchedAt ? new Date(d.fetchedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "just now") + (d.source ? " · " + d.source : "") + "."));
  }
  // ---------- hooks used by index.html ----------
  function renderAll() { renderDaily(); renderBoard(); renderEditor(); }
  window.showChores = () => {
    if (!built) build();
    if (followToday) view = noon(new Date());
    renderAll();
  };
  window.refreshChoresWeather = () => { if (built && pane === "weather") renderWeather(); };
  if (typeof currentTab === "function" && currentTab() === "chores") setTab("chores", false);
})();
