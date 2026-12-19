/**
 * Geometry of the workstation photograph, in *source image pixels*
 * (the original 1024×768 frame; the shipped JPEG is a 2× upscale so
 * everything is expressed relative to SCENE.w/SCENE.h).
 */
export const SCENE = { w: 1024, h: 768, src: `${import.meta.env.BASE_URL}scene/workstation.jpg` };

/** The CRT glass (inner dark rectangle of the monitor). */
export const GLASS = { x: 337, y: 151, w: 289, h: 210 };

/**
 * The lit picture inside the glass. A real CRT never paints to the edge of
 * the tube: there is a black border around the image (underscan).
 */
export const PICTURE = { x: GLASS.x + 9, y: GLASS.y + 8, w: GLASS.w - 18, h: GLASS.h - 16 };

/** Physical power button on the tower (the lower square button). */
export const POWER = { x: 616, y: 473, w: 30, h: 29 };

/** The power LED to the left of the button. */
export const LED = { x: 612.5, y: 486.5, r: 2.6 };

/** The green "12:00" on the clock radio and on the VCR: nobody ever set them. */
export const CLOCK_DIGITS = { x: 130, y: 429, w: 64, h: 25 };
export const VCR_DIGITS = { x: 848, y: 156, w: 25, h: 12 };

/** Logical resolution of the screen: 800×600-class, matched to the picture's aspect. */
export const SURFACE = { w: 800, h: Math.round(800 * PICTURE.h / PICTURE.w) };

/** Fraction of the viewport height where the glass center should sit when zoomed out. */
export const FRAME_Y = 0.38;
