/*
 * For everything the game writes into the page while it runs. A browser works out the styles anew after
 * every write, even if the value is the old one, and a phone would do so for every single picture.
 */

export function setText(element: HTMLElement, value: string): void {
  if (element.textContent !== value) element.textContent = value;
}

export function setShown(element: HTMLElement, shown: boolean): void {
  if (element.hidden === shown) element.hidden = !shown;
}
