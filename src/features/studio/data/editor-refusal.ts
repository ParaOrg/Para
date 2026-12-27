/**
 * A refusal whose words are for the editor, to be shown as they are. Any other error on the way to
 * a save has the network's or the database's own words: for the console.
 */
export class EditorRefusal extends Error {}
