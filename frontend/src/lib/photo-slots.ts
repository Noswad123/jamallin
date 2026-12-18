// Stable placement identities, independent of original library filenames.
export const photoSlots = { about: { portrait: 1, everyday: 2 } } as const;

export const photoSlotNames: Record<number, string> = {
	[photoSlots.about.portrait]: 'about-portrait',
	[photoSlots.about.everyday]: 'about-everyday'
};
