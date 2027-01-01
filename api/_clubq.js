// Puzzles written for this game. Percentages are a guide to difficulty, not polled.
const q = (text, answers, why, extra = {}) => ({ text, answers: [].concat(answers), why, ...extra });
const square = (() => { let s = ''; for (let i = 0; i < 4; i++) s += `M10 ${10 + i * 60}H190M${10 + i * 60} 10V190`; return `<svg viewBox="0 0 200 200"><path d="${s}" stroke="#17102e" stroke-width="5" fill="none"/></svg>`; })();
const triangle = '<svg viewBox="0 0 200 180"><path d="M100 10L10 170H190ZM100 10L55 170M100 10L100 170M100 10L145 170" stroke="#17102e" stroke-width="5" fill="none" stroke-linejoin="round"/></svg>';

exports.games = [
  [
    q('Which is the odd one out?', 'Carrot', 'The others are fruit.', { options: ['Apple', 'Banana', 'Carrot', 'Grape'] }),
    q('If yesterday was Friday, what day is tomorrow?', ['Sunday', 'Sun'], 'Today is Saturday.'),
    q('What number comes next?', ['32', 'thirty two'], 'Each number doubles.', { show: '1  2  4  8  16  ?' }),
    q('Which word can be typed using only the top row of letters on a keyboard?', 'Typewriter', 'Every letter of TYPEWRITER is on the QWERTY row.', { options: ['Typewriter', 'Keyboard', 'Computer', 'Monitor'] }),
    q('What letter comes next?', ['S', 'Saturday', 'Sat'], 'Days of the week: Saturday.', { show: 'M  T  W  T  F  ?' }),
    q('How many months of the year have at least 30 days?', ['11', 'eleven'], 'Every month except February.'),
    q('Which letter comes two before the letter that is three after H?', 'I', 'Three after H is K, and two before K is I.'),
    q('A shirt and tie cost £22. The shirt costs £20 more than the tie. How much is the tie, in pounds?', ['1', '1.00', 'one', '1 pound', 'one pound'], 'Tie £1, shirt £21.'),
    q('What letter comes next?', ['D', 'December', 'Dec'], 'The months of the year: December.', { show: 'J F M A M J J A S O N ?' }),
    q('In a race, you overtake the person in second place. What position are you in now?', ['2', '2nd', 'second'], 'You take their place. First is still ahead.'),
    q('How many squares are there in this picture?', ['14', 'fourteen'], '9 small, 4 medium and 1 large.', { art: square }),
    q('A snail climbs 3 metres up a 10 metre wall each day and slips 2 metres each night. On which day does it reach the top?', ['8', '8th', 'eight', 'eighth', 'day 8'], 'After 7 nights it is at 7 metres, and on day 8 it climbs the last 3.'),
    q('What letter comes next?', ['E', 'eight'], 'One, Two, Three… Eight.', { show: 'O T T F F S S ?' }),
    q('Counting up from zero, what is the first number with an A in its spelling? Ignore the word “and”.', ['1000', '1,000', 'thousand', 'one thousand', 'a thousand'], 'No number before one thousand has an A.'),
    q('Which is the only number whose letters, written in English, are in alphabetical order?', ['40', 'forty'], 'F, O, R, T, Y.')
  ],
  [
    q('Which is usually the heaviest?', 'Horse', 'By several hundred kilos.', { options: ['Mouse', 'Cat', 'Horse', 'Dog'] }),
    q('How many sides do a triangle and a square have altogether?', ['7', 'seven'], '3 + 4.'),
    q('Which word means the opposite of ANCIENT?', 'Modern', 'Ancient means very old.', { options: ['Old', 'Modern', 'Dusty', 'Huge'] }),
    q('What letter comes next?', 'I', 'Every other letter.', { show: 'A  C  E  G  ?' }),
    q('Fold a sheet of paper in half, then in half again. How many layers are there?', ['4', 'four'], 'Each fold doubles the layers.'),
    q('Sam’s mum has three children. Two are called April and May. What is the third called?', 'Sam', 'It is Sam’s mum!'),
    q('Which word can follow all of these?', 'Flower', 'Sunflower, cauliflower, wallflower.', { show: 'SUN   CAULI   WALL' }),
    q('What number comes next?', ['30', 'thirty'], 'The days in each month: June has 30.', { show: '31  28  31  30  31  ?' }),
    q('A farmer has 17 sheep and all but 9 run away. How many are left?', ['9', 'nine'], '“All but 9” means 9 stay.'),
    q('Which word reads the same when turned upside down?', 'SWIMS', 'Turn SWIMS half a circle and it still says SWIMS.', { options: ['DAD', 'SWIMS', 'MOM', 'BOB'] }),
    q('Writing every number from 1 to 100, how many times do you write the digit 7?', ['20', 'twenty'], 'Ten in the units (7, 17…97) and ten in the tens (70–79).'),
    q('How many triangles are there in this picture?', ['10', 'ten'], '4 single, 3 double, 2 triple and 1 whole.', { art: triangle }),
    q('What comes next?', '312211', 'Each line reads out the one before: three 1s, two 2s, one 1.', { show: '1, 11, 21, 1211, 111221, ?' }),
    q('At quarter past three, how many degrees are there between the two hands of a clock?', ['7.5', '7 1/2', '7½', 'seven and a half'], 'The hour hand has moved a quarter of the way from 3 to 4.'),
    q('What number comes next?', ['3', 'three'], 'They are in alphabetical order: …seven, six, three, two, zero.', { show: '8, 5, 4, 9, 1, 7, 6, ?' })
  ],
  [
    q('Which one is not a colour?', 'Chair', 'You sit on it.', { options: ['Red', 'Blue', 'Chair', 'Green'] }),
    q('What day comes two days after Monday?', ['Wednesday', 'Wed'], 'Tuesday, then Wednesday.'),
    q('Which of these numbers is odd?', '37', 'The others divide by 2.', { options: ['14', '22', '37', '40'] }),
    q('What is one banana worth?', ['3', 'three'], 'An apple is 5, so a banana is 3.', { show: '🍎 + 🍎 = 10\n🍎 + 🍌 = 8' }),
    q('Which word is spelt wrongly?', 'Accomodate', 'It needs two Ms: accommodate.', { options: ['Necessary', 'Rhythm', 'Accomodate', 'Separate'] }),
    q('What letter comes next?', 'R', 'Backwards, skipping one each time.', { show: 'Z  X  V  T  ?' }),
    q('Which word can go in front of all of these?', 'Foot', 'Football, footprint, footstep.', { show: 'BALL   PRINT   STEP' }),
    q('If 5 machines make 5 cakes in 5 minutes, how many minutes do 100 machines take to make 100 cakes?', ['5', 'five', '5 minutes'], 'Each machine takes 5 minutes per cake.'),
    q('A brick weighs 1kg plus half a brick. How many kilos does the brick weigh?', ['2', '2kg', 'two'], 'Half the brick is 1kg.'),
    q('“Brothers and sisters I have none, but that man’s father is my father’s son.” Who is in the photo?', 'My son', '“My father’s son” is me, so I am his father.', { options: ['Me', 'My son', 'My father', 'My nephew'] }),
    q('A lily patch doubles in size every day and covers a pond in 48 days. On which day does it cover half?', ['47', '47th', 'day 47'], 'It doubles from half to whole on the last day.'),
    q('A drawer holds 10 black and 10 white socks. In the dark, how many must you take to be certain of a white pair?', ['12', 'twelve'], 'The first 10 could all be black.'),
    q('A cube is painted all over, then cut into 27 equal small cubes. How many have paint on exactly two faces?', ['12', 'twelve'], 'One in the middle of each of the 12 edges.'),
    q('How many times in 24 hours do the hour and minute hands of a clock overlap?', ['22', 'twenty two', 'twenty-two'], '11 times every 12 hours.'),
    q('What number comes next?', ['18', 'eighteen'], 'Square numbers written backwards: 16, 25, 36, 49, 64, then 81.', { show: '61, 52, 63, 94, 46, ?' })
  ]
];
