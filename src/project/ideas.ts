// Ideas for films to go and shoot (SPEC 4.10). Built in, so they need no AI key and no internet.
// Every part must be safe to film at home or in a garden: no roads, water, heights, fire,
// weapons, strangers, or going off alone (SPEC 5.3). Checked by eye and in plan.test.ts.
export type Section = "beginning" | "middle" | "end";

export type Idea = {
  id: string;
  emoji: string;
  title: string;
  /** What happens, for the card. */
  about: string;
  /** What to film and how, two for each of the beginning, middle and end. */
  parts: [what: string, how: string][];
};

/** Which section each of an idea's six parts is in. */
export const IDEA_SECTIONS: Section[] = ["beginning", "beginning", "middle", "middle", "end", "end"];

export const IDEAS: Idea[] = [
  {
    id: "lost-teddy", emoji: "🧸", title: "The Lost Teddy", about: "Teddy has gone missing. Can the clues lead you to the hiding place?",
    parts: [
      ["Show the empty place where Teddy sits.", "Close up. Hold still for five seconds."],
      ["Someone sees that Teddy has gone. Oh no!", "Film their face, close up."],
      ["Find a clue on the floor.", "Point the camera down at the clue."],
      ["Look in three silly places.", "Make a short clip of each place."],
      ["There's Teddy! Show the hiding place.", "Start on the wall, then turn slowly to Teddy."],
      ["Everyone cheers and hugs Teddy.", "Stand back so we can see everybody."],
    ],
  },
  {
    id: "toy-party", emoji: "🎉", title: "The Secret Toy Party", about: "What do the toys do when nobody is looking? They have a party!",
    parts: [
      ["Say goodnight to your toys and go out.", "Stand back so we can see the room."],
      ["A toy peeks out from behind something.", "Film from low down, as tall as a toy."],
      ["The toys arrive one by one.", "Hide your hand and slide each toy in."],
      ["The toys dance.", "Wiggle them from behind, close up."],
      ["Footsteps! The toys all stop.", "Hold very still for five seconds."],
      ["You come back. One toy is in the wrong place!", "Film the toy close up, then your face."],
    ],
  },
  {
    id: "tiny-explorer", emoji: "🔎", title: "The Tiny Explorer", about: "A tiny toy goes on a very big trip across your home.",
    parts: [
      ["Your toy explorer packs a tiny bag.", "Close up, from low down."],
      ["The explorer sets off across the floor.", "Stand back so the toy looks very small."],
      ["The explorer climbs a mountain of cushions.", "Film from low down, looking up."],
      ["The explorer walks through a jungle of plants.", "Put a leaf near the camera."],
      ["The explorer finds treasure.", "Close up. Hold still for five seconds."],
      ["The explorer goes home for tea.", "Follow the toy slowly from the side."],
    ],
  },
  {
    id: "robot-helper", emoji: "🤖", title: "My Robot Helper", about: "You build a robot to do your jobs. It gets everything wrong!",
    parts: [
      ["Build a robot costume from boxes.", "Make a few short clips of the building."],
      ["The robot wakes up and says hello.", "Start at its feet and go slowly up."],
      ["The robot tries to tidy a room.", "Stand back so we see the whole mess."],
      ["The robot puts a sock in a silly place.", "Close up on the sock."],
      ["You show the robot how to help.", "Film both of you from the side."],
      ["You and the robot do a happy dance.", "Stand back so we can see your feet."],
    ],
  },
  {
    id: "nature-show", emoji: "🌿", title: "Wild Garden", about: "Make a nature show about a garden or park, with you as the star.",
    parts: [
      ["Say hello and tell us where you are.", "Stand near the camera so we can hear you."],
      ["Show the whole place.", "Turn slowly from one side to the other."],
      ["Find something tiny, like a leaf or a bug.", "Close up. Look, but don't touch."],
      ["Whisper a fact about what you found.", "Film your face, near the camera."],
      ["Pretend to be a wild animal in the grass.", "Film from far away, like a real nature show."],
      ["Say goodbye and wave.", "Hold still for five seconds at the end."],
    ],
  },
  {
    id: "cooking-show", emoji: "🥪", title: "The Silliest Cooking Show", about: "A very proud chef makes the silliest sandwich ever. No cooking needed.",
    parts: [
      ["The chef says hello and bows.", "Stand back so we can see the chef's hat."],
      ["Show all the food on the table.", "Move the camera slowly along the table."],
      ["Build the sandwich, one thing at a time.", "Film the hands from above."],
      ["Add something that makes everyone gasp.", "Film their faces, close up."],
      ["Someone takes a big bite.", "Close up, from the side."],
      ["Is it yummy or yucky? Show their face!", "Hold still and wait for the face."],
    ],
  },
  {
    id: "talking-pet", emoji: "🐾", title: "If My Pet Could Talk", about: "Film a pet or a cuddly toy. Then add its voice in the app.",
    parts: [
      ["Show your star waking up.", "Close up, from low down."],
      ["Show the star's favourite place.", "Stand back so we can see it all."],
      ["The star looks at something.", "Film its face, then what it can see."],
      ["The star goes for a walk indoors.", "Follow slowly behind."],
      ["The star gets a treat or a cuddle.", "Close up. Move slowly and stay calm."],
      ["The star goes back to sleep.", "Hold still for five seconds."],
    ],
  },
  {
    id: "time-machine", emoji: "⏰", title: "The Cardboard Time Machine", about: "Climb in a box, press the button, and see where you land.",
    parts: [
      ["Show your time machine box.", "Walk slowly round it."],
      ["Climb in, press the button and shake!", "Wobble the camera a little."],
      ["Step out in the past. Who do you meet?", "Dress up someone you know."],
      ["Step out in the future. What's new?", "Film from low down so it looks huge."],
      ["The button is stuck! Fix it together.", "Close up on your hands."],
      ["You're home, but something is different.", "Film the strange thing, close up."],
    ],
  },
  {
    id: "sports-day", emoji: "🏅", title: "The Slow Motion Games", about: "The world's slowest sports day, with very serious players.",
    parts: [
      ["The players walk in and wave.", "Film from low down so they look tall."],
      ["Show the players' serious faces.", "Close up on each face."],
      ["Race across the grass or carpet, very slowly.", "Stand at the side and hold still."],
      ["Someone stops to eat a snack.", "Close up on the snack."],
      ["The winner crosses the line.", "Stand by the line and let them come to you."],
      ["Give out medals made of paper.", "Stand back so we can see everybody."],
    ],
  },
  {
    id: "sock-mystery", emoji: "🧦", title: "The Odd Sock Mystery", about: "Where do odd socks go? A clever detective finds out.",
    parts: [
      ["Show one sock all alone.", "Close up. Hold still for five seconds."],
      ["The detective arrives with a notebook.", "Start at the shoes and go slowly up."],
      ["The detective asks people you know about the sock.", "Film each answer near the camera."],
      ["Follow a trail of tiny clues.", "Point the camera down and walk slowly."],
      ["Find where all the odd socks live!", "Open the hiding place in front of the camera."],
      ["The detective is wearing odd socks too.", "Close up on the feet."],
    ],
  },
  {
    id: "news", emoji: "📰", title: "The Very Small News", about: "Read the news about tiny things that happened at home today.",
    parts: [
      ["The news reader says hello from a desk.", "Hold still. Film from the front."],
      ["Tell the big story: someone lost a spoon!", "Close up on the news reader."],
      ["A reporter shows us where it happened.", "Stand back so we can see the place."],
      ["Ask someone you know what they saw.", "Get near so we can hear them."],
      ["Do the weather for each room.", "Point at a map you drew."],
      ["Say goodnight and tidy your papers.", "Hold still for five seconds at the end."],
    ],
  },
  {
    id: "shrinking", emoji: "🔬", title: "Help, I've Shrunk!", about: "One sip of a silly drink, and everything around you is giant.",
    parts: [
      ["Show a cup with a label: Do not drink.", "Close up. Water is fine for the drink."],
      ["Take a sip and look surprised.", "Film your face, close up."],
      ["Look up at a giant chair.", "Put the camera on the floor, looking up."],
      ["Hide from a giant shoe.", "Hold the shoe near the camera."],
      ["Find the drink that makes you big again.", "Stand far away so you look small."],
      ["You're big again. Now the cat has shrunk!", "Use a tiny toy cat, close up."],
    ],
  },
];
