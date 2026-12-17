/**
 * Ref for a status banner that sits at the top of a long page: scrolls it into
 * view when it appears, so a message is never shown off screen. Give the
 * element `key={text}` so a new message is revealed too.
 */
export function reveal(node: HTMLElement | null) {
  node?.scrollIntoView({ block: "nearest", behavior: "smooth" });
}
