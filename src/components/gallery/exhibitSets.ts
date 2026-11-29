// Each published work can have a room of its own in the gallery: a set built from the
// work itself, a name for that room, and a short wall text saying why it looks the way
// it does. Keyed by piece id, which never changes once an issue is published. Works
// without an entry hang in the standard room for their medium.
//
// Wall texts describe the room and quote the work. They must not add facts about the
// contributors beyond what the work, its caption or its partner already say.

export type SetId =
  | "white-room"
  | "visiting-room"
  | "classroom"
  | "open-sky"
  | "kitchen-table"
  | "records-room"
  | "chapel"
  | "rehearsal-room";

export interface ExhibitSet {
  set: SetId;
  /** Shown above the title in place of the medium's room name. */
  room: string;
  story: string;
}

export const exhibitSets: Record<string, ExhibitSet> = {
  // Issue 01, Incarceration
  "preview-fd87952c-a1dc-46fb-a967-688d22fa99d8": {
    set: "white-room",
    room: "The white room",
    story:
      "Built from the poem’s own words: white walls “every time I turn,” a steel table to sit at “watching people go by,” and a cold that “feels like winter.” One window sits too high to see out of, onto the outside the writer misses.",
  },
  "preview-8bd3629b-ef08-4704-ac18-be480201b6a2": {
    set: "visiting-room",
    room: "The visiting room",
    story:
      "The painting hangs where its moment happens: a prison visiting room, with fixed rows of chairs and a door at the far end. Here a visit ends with the children walking out while their fathers stay behind.",
  },
  "preview-4fcc8d22-f990-4cfc-a97b-1539bf25809b": {
    set: "classroom",
    room: "The classroom",
    story:
      "Its makers are students at Echo Glen High School, and its voices are students at Issaquah and Renton High Schools, so the film plays in a classroom, over the chalkboard, to rows of empty desks.",
  },
  "preview-45988d89-7ba9-4066-a450-041d89421134": {
    set: "open-sky",
    room: "Under open sky",
    story:
      "“Give me wings so I can fly.” Made by people inside Washington State Penitentiary, this song is heard in the one room of the gallery with no ceiling, under an evening sky.",
  },
  // Issue 02, A Message
  "preview-cff4aaef-6007-4b72-91fd-96a9b94090a6": {
    set: "kitchen-table",
    room: "The kitchen table",
    story:
      "The poem is a letter to a mother, so it is read at home: a kitchen table set for two under a lamp left on, with family photographs on the wall and one chair still waiting.",
  },
  "preview-d52f32e8-6acc-46eb-a55e-3d5f59992693": {
    set: "records-room",
    room: "The records room",
    story:
      "The portrait hangs in an old penitentiary records room, against the height chart used for intake photographs. Herbert Niccolls Jr. was twelve, the youngest person ever imprisoned at Washington State Penitentiary.",
  },
  "preview-4a443e51-fee6-4016-9e71-fdb8e65f241c": {
    set: "chapel",
    room: "The chapel",
    story:
      "A letter addressed to God is screened in a small, quiet chapel: plain pews, candlelight, and two tall windows.",
  },
  "preview-f74f16e5-1722-4b9a-ac56-02266ac8f255": {
    set: "rehearsal-room",
    room: "The rehearsal room",
    story:
      "The Bridge Music Project runs songwriting workshops where young people write their own songs alongside mentors. Its still hangs in a rehearsal room of painted block, amplifiers and a guitar waiting on its stand.",
  },
};
