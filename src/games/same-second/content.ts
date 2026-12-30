import type { Kind } from './scene.ts';

/** One setup. `line` is read aloud. `{n}` is filled in by the scene. */
export interface Setup { id: string; kind: Kind; line: string; tap: string }

/** What the eye watches, the order to tap, then six or more ways to tell it: [id, line, tap (when it differs)]. */
const make = (kind: Kind, tap: string, lines: [string, string, string?][]): Setup[] =>
  lines.map(([id, line, own]) => ({ id: `${kind}-${id}`, kind, line, tap: own ?? tap }));

export const setups: Setup[] = [
  ...make('countdown', 'Tap on zero.', [
    ['rocket', 'This rocket is taking your loudest uncle to the moon. Nobody wants to miss it.'],
    ['oven', 'The oven opens at zero. The cookies have been told nothing.'],
    ['photo', 'Family photo on zero. Someone is already blinking.'],
    ['pool', 'Everyone jumps in the pool on zero. Dad said he goes first. Dad is lying.'],
    ['sale', 'The rice cooker sale starts at zero. Your aunt has brought her elbows.'],
    ['bomb', 'At zero this cake shoots glitter. It is a very serious birthday.'],
    ['alarm', 'You have this long until Monday starts.'],
  ]),
  ...make('ball', 'Tap when it comes out the other side.', [
    ['laddoo', 'One laddoo has escaped from the wedding buffet. It is about to roll behind a wall.'],
    ['meatball', 'Somebody sneezed, and off rolled the last meatball.'],
    ['orange', 'An orange has quit the fruit bowl to start a new life.'],
    ['bowling', 'This ball left the bowling alley an hour ago. It has places to be.'],
    ['planet', 'A very small planet is passing behind your neighbour’s fence.'],
    ['gulab', 'A gulab jamun is rolling to freedom. Do not eat it. Not yet.'],
    ['pea', 'The dog has seen this pea. The pea does not know.'],
  ]),
  ...make('snail', 'Tap when the snail reaches the lettuce.', [
    ['late', 'Gary the snail is late for lunch. He left on Tuesday.'],
    ['race', 'The final of the hundred metre sprint. There is one runner. He is a snail.'],
    ['date', 'It’s a first date. She is a lettuce. He is doing his best.'],
    ['delivery', 'Your food is on its way. This is your driver.'],
    ['police', 'A high-speed police chase, as performed by a snail.'],
    ['gym', 'He joined the gym in January. This is his warm-up.'],
  ]),
  ...make('kettle', 'Tap when the kettle screams.', [
    ['guests', 'Guests have arrived and there is no milk. Only the kettle can speak for us now.'],
    ['opera', 'This kettle trained for six years at the opera.'],
    ['drama', 'The kettle has heard some gossip and cannot hold it in much longer.'],
    ['meeting', 'This meeting could have been an email. The kettle agrees.'],
    ['noodles', 'Midnight noodles. If the kettle wakes your mother, you never met us.'],
    ['toe', 'The kettle has just stubbed its toe. Wait for it.'],
  ]),
  ...make('feels', 'Tap when it feels like {n} seconds.', [
    ['plank', 'You are holding a plank and regretting everything. You promised {n} seconds.'],
    ['floor', 'The biscuit fell on the floor. In this house the rule is {n} seconds.'],
    ['hug', 'A distant relative is hugging you. The hug lasts {n} seconds.'],
    ['photo', 'Hold your smile for the photo. The photographer needs {n} seconds and a new job.'],
    ['mic', 'You unmuted yourself by accident. It took you {n} seconds to notice.'],
    ['spicy', 'You said you like it spicy. In {n} seconds you will change your mind.'],
    ['goose', 'A goose is staring at you. Do not move for {n} seconds.'],
  ]),
  ...make('sneeze', 'Tap on the CHOO.', [
    ['grandpa', 'Grandpa is about to sneeze. The curtains are frightened.'],
    ['library', 'A sneeze is coming, in the quietest library in the world.'],
    ['wedding', '“Does anyone object to this wedding?” And then a nose began to tickle.'],
    ['cards', 'You have just finished a house of cards. Your nose has other plans.'],
    ['pepper', 'Someone opened the pepper. We all know how this ends.'],
    ['tiger', 'You are hiding from a tiger. The hiding place is full of feathers.'],
  ]),
  ...make('lift', 'Tap when the lift reaches floor {n}.', [
    ['fart', 'Six people in a lift. One of them did something. Everyone is going to floor {n}.'],
    ['boss', 'Just you and your boss, all the way to floor {n}. You have already discussed the weather.'],
    ['pizza', 'You are holding someone else’s pizza. Hold on until floor {n}.'],
    ['music', 'The lift is playing a flute version of your wedding song. You get out at floor {n}.'],
    ['toilet', 'The toilet is on floor {n}. You had three cups of tea.'],
    ['wave', 'You waved goodbye, then got in the same lift. Floor {n} is a long way up.'],
  ]),
  ...make('whistles', 'Tap on the third whistle.', [
    ['amma', 'Amma said: three whistles, then turn it off. She will know if you forget.'],
    ['phone', 'You had one job. Three whistles. But a cousin just sent you a video.'],
    ['neighbours', 'The whole building is counting your dal. Three whistles.'],
    ['nap', 'Dad is asleep in front of the cooker. The third whistle is the one that gets him.'],
    ['spy', 'The secret signal is three whistles. The spy is a pressure cooker.'],
    ['rajma', 'The rajma has been soaking since yesterday. It wants three whistles and an apology.'],
  ]),
  ...make('balloon', 'Tap when the balloon pops.', [
    ['clown', 'The clown says he knows when to stop. The clown has been wrong before.'],
    ['uncle', 'Uncle is blowing this up himself. He refuses to use the pump.'],
    ['ego', 'This balloon has just been told it is very talented.'],
    ['cat', 'The balloon is getting bigger. The cat is getting closer.'],
    ['rent', 'This is not a balloon. This is the price of tomatoes.'],
    ['lunch', 'This is your stomach at a wedding. Someone is bringing more rice.'],
  ]),
  ...make('piano', 'Tap when the piano lands.', [
    ['movers', 'The movers said they had it. The movers did not have it.'],
    ['lessons', 'You told your mother you did not want piano lessons. She has thrown it out of the window.'],
    ['hat', 'A man stops to pick up a coin. High above him, a rope makes a funny noise.'],
    ['music', 'Beethoven’s last work, for piano and pavement.'],
    ['parking', 'You found the perfect parking space. Right under a piano.'],
    ['ghost', 'The ghost wanted attention. The ghost pushed the piano.'],
  ]),
  ...make('song', '', [
    ['birthday', 'Sing it in your head. The restaurant staff are coming and you cannot escape.', 'Tap on the second “you”.'],
    ['twinkle', 'Sing it in your head. The baby was nearly asleep.', 'Tap on “are”.'],
    ['row', 'Sing it in your head. The boat has a small hole. Do not mention the hole.', 'Tap on “dream”.'],
    ['london', 'Sing it in your head. The engineers would like a word.', 'Tap on “lady”.'],
    ['jingle', 'Sing it in your head. The shops started playing this in September.', 'Tap on “way”.'],
    ['johny', 'Sing it in your head. There is sugar all over his face.', 'Tap on the first “ha”.'],
  ]),
  ...make('chai', 'Tap when the glass is full.', [
    ['stop', 'You said “just half a cup”. She did not hear you. She has never heard anyone.'],
    ['table', 'New white tablecloth. Very full glass. Everyone be brave.'],
    ['chat', 'He is pouring chai and telling a story. He is only looking at the story.'],
    ['fifth', 'This is your fifth chai today. You can hear colours.'],
    ['train', 'The train is about to leave, and the chai man will not be hurried.'],
    ['biscuit', 'Your biscuit is ready. The chai is not. Your biscuit is losing hope.'],
  ]),
  ...make('silence', 'Tap when the silence is too much.', [
    ['marriage', 'At dinner, an aunty asks when you are getting married. Nobody speaks.'],
    ['joke', 'You told your best joke. Nobody laughed. Somewhere, a spoon falls.'],
    ['name', '“You remember my name, don’t you?” You do not.'],
    ['price', 'You say what the shoes cost. Your father puts down his newspaper.'],
    ['door', 'The guests said goodbye at the door. They are still at the door.', 'Tap when they finally leave.'],
    ['ad', 'Your show is starting, right after this advert for a mop.', 'Tap when you would hit skip.'],
    ['dal', 'You can smell something. You are very comfortable on this couch.', 'Tap when you would get up and check the dal.'],
    ['call', '“Can you hear me? Hello? I think he’s frozen.”', 'Tap when you would hang up.'],
    ['wave', 'You waved at a stranger. They were not waving at you. Your hand is still up.', 'Tap when you would put your hand down.'],
  ]),
  ...make('loading', 'Tap when it reaches 100%.', [
    ['update', 'Your laptop would like to update. You have a meeting now.'],
    ['brain', 'You walked into this room for a reason. Your brain is looking for it.'],
    ['dad', 'Dad is typing a text message with one finger.'],
    ['wifi', 'The Wi-Fi password is on the back of the fridge. The page is trying its best.'],
    ['teen', 'You asked a teenager to do the dishes. The request is being processed.'],
    ['grandma', 'Grandma is sending one photo. It is very large, and it is of her thumb.'],
  ]),
];
