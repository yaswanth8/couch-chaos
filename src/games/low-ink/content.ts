/** Each line is six things with a similar outline. The first strokes of any of them could be another. */
const lines = `
lighthouse, rocket, candle, lipstick, chess rook, salt shaker
pizza slice, party hat, ice cream cone, carrot, traffic cone, tent
donut, tire, life ring, bagel, dartboard, roulette wheel
snake, garden hose, river, shoelace, scarf, spaghetti
hedgehog, hairbrush, cactus, pineapple, porcupine, chestnut
umbrella, mushroom, jellyfish, parachute, lampshade, acorn
banana, canoe, crescent moon, boomerang, smile, hammock
eyeglasses, bicycle, handcuffs, binoculars, headphones, bra
giraffe, crane, streetlight, swan, flamingo, desk lamp
turtle, igloo, helmet, ladybug, contact lens, army tank
sun, spider, dandelion, sea urchin, snowflake, ship’s wheel
ladder, railway track, zipper, bookshelf, fire escape, film strip
hot-air balloon, light bulb, lollipop, pear, acorn, strawberry
sword, cross, airplane, dagger, windmill, corkscrew
octopus, mop, squid, palm tree, wig, chandelier
teapot, watering can, elephant, kettle, gravy boat, genie lamp
book, laptop, sandwich, butterfly, open door, greeting card
bow tie, candy, fish, hourglass, dumbbell, bone
guitar, violin, tennis racket, banjo, frying pan, magnifying glass
key, spoon, golf club, toothbrush, screwdriver, paintbrush
camel, mountains, roller coaster, sea monster, suspension bridge, caterpillar
crown, castle, picket fence, tulip, birthday cake, bear trap
bathtub, boat, couch, wheelbarrow, sleigh, shoe
rabbit, scissors, peace sign, slingshot, snail, TV antenna
clock, compass, coin, pizza, plate, steering wheel
ghost, tooth, bell, pillowcase, tombstone, chess pawn
kite, diamond, stingray, road sign, baseball field, arrowhead
bus, loaf of bread, train car, harmonica, stapler, eraser
hammer, axe, flag, mailbox, pickaxe, gavel
witch’s hat, volcano, funnel, beehive, tipi, megaphone
owl, bowling pin, penguin, pear, Russian doll, vase
crab, scorpion, lobster, octopus, excavator, claw machine
whale, submarine, peanut, pickle, blimp, zucchini
chair, stepladder, stroller, grasshopper, throne, shopping cart
trumpet, vacuum cleaner, hair dryer, pipe, faucet, saxophone
snowman, figure eight, peanut, chess bishop, gourd, pepper mill
tree, broccoli, cotton candy, afro, cloud, sheep
arrow, fishing rod, feather, pencil, dart, thermometer
envelope, picture frame, TV, microwave, suitcase, gift box
bat, moustache, seagull, coat hanger, bow, manta ray
heart, apple, peach, butt, cherry, tomato
spiral staircase, spring, tornado, DNA, curly fries, unicorn horn
pretzel, knot, brain, ampersand, rose, ball of yarn
star, starfish, maple leaf, sheriff badge, snow angel, ninja star
anchor, fish hook, flamingo, candy cane, seahorse, question mark
pumpkin, basketball, orange, disco ball, beach ball, planet
saw, comb, crocodile, mountain range, bread knife, lightning bolt
truck, camera, toaster, caravan, fire engine, piano
duck, rubber glove, kangaroo, goose, vulture, sock puppet
eye, football, lemon, almond, leaf, surfboard
keyboard, chocolate bar, calculator, waffle, crossword, window
bucket, flowerpot, coffee cup, drum, thimble, popcorn tub
bird’s nest, bowl of noodles, hat, salad, basket, life raft
sock, boot, map of Italy, hockey stick, Christmas stocking, golf club
skateboard, seesaw, bench, sled, ironing board, diving board
wine glass, trophy, goblet, plunger, satellite dish, birdbath
fan, flower, propeller, daisy, pinwheel, wind turbine
cow, table, dog, horse, pig, camel
dinosaur, dragon, lizard, iguana, chameleon, anteater
nose, slide, shark fin, sail, ramp, wedge of cheese
wave, eyebrow, hill, rainbow, ski jump, elephant trunk
bee, pill, wasp, football jersey, zebra, barrel
backpack, robot, vending machine, refrigerator, gravestone, phone booth
earring, water drop, guitar pick, avocado, tear, flame
trampoline, drum kit, pool table, hot tub, cake stand, stool
motorcycle, tractor, wheelchair, tricycle, unicycle, lawn mower
ant, snail, string of beads, bunch of grapes, barbell, dachshund
sunflower, lion, sunrise, cookie, clock, hand mirror
rake, fork, broom, trident, garden gate, hand
glove, turkey, peacock, coral, antler, foam finger
baby bottle, spray can, fire extinguisher, perfume, ketchup, shampoo
peas in a pod, caterpillar, zipper, zip line, necklace, bean
paper airplane, stealth bomber, shark, manta ray, napkin, hang glider
burger, UFO, cowboy hat, stack of pancakes, macaron, clam
bridge, rainbow, headband, croissant, horseshoe, tunnel
taco, half moon, watermelon slice, hair clip, handheld fan, rowing boat
cat, fox, owl, devil, Batman mask, bull
hot dog, crayon, sleeping bag, submarine, burrito, cigar
Eiffel Tower, oil rig, radio mast, ladder, Christmas tree, rocket launch pad
swing, birdcage, trapeze, guillotine, soccer goal, clothesline
cannon, telescope, wheel of cheese, bazooka, film projector, rolling pin
toilet, throne, desk, washing machine, high chair, tuba
paperclip, trombone, maze, race track, safety pin, intestines
tie, fish skeleton, exclamation mark, ice pop, kayak paddle, bookmark
barn, birdhouse, church, doghouse, piggy bank, milk carton
grapes, pile of leaves, caviar, bubble bath, raspberry, wasp nest
`;

export interface OutlineSet { id: string; words: string[] }
export const sets: OutlineSet[] = lines.trim().split('\n').map((l) => {
  const words = l.split(',').map((w) => w.trim());
  return { id: words[0], words };
});
