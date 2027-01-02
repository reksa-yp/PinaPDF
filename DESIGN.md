# Design

PinaPDF on screen: a deep blue head with a faint pineapple-skin lattice, a white ribbon of labelled tools, and the page as the brightest thing on a light blue desk. Chosen by the owner on 2 January 2027 as a test, from three directions, then recoloured to blue.

- **Colour.** Blue `#102f5e` for the head. Mango `#f5b42d` only for the main button, the current thumbnail and, lightened, for the active tool. Tool icons in one blue, `#1a4f96`. Every token has a dark pair in `renderer/style.css`. No colour per tab: the owner rejected it.
- **Lattice.** Diamonds in `#214a83` on the head, in the empty space beside the open files, and on the start page. Nowhere else.
- **Type.** Onest for the interface, Gabarito for the name and large titles. Body 15 px, tool labels 12.5 px.
- **Layout.** Title row with quick tools and open files, ribbon tabs, ribbon, then work area. Ribbon fits 1200 px. Large tools have the icon above the label; small ones stack three high.
- **States.** Hover is a light blue tint, active a light mango fill, focus a 2 px ring, disabled 38 % opacity.
- **Motion.** 150 ms on hover fills only.
