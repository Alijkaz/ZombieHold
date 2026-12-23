// The words of the story, one entry per level. intro = shown when you arrive, film = [second, line] while driving on
export const STORY = [
  { intro: 'This wagon is the only way out. Buy its parts from the shopkeeper, and don\'t let them wreck it.', film: [[1.6, 'It runs. Go, go, go!'], [5, 'We made it. Nothing but road from here.'], [9.7, 'What was that bang?'], [12, 'No. No, no, no. Not here.']] },
  { intro: 'The car is dead again and the road is gone. Shoot the swollen ones from a distance, they burst.', film: [[1.6, 'Hold on to something!'], [6, 'Don\'t stop. Don\'t stop for anything.'], [12.5, 'Is that the sun?'], [15.5, 'You made it out.']] },
];
export const lineAt = (lines, t) => { let s = ''; for (const [at, line] of lines) if (t >= at) s = line; return s; };
