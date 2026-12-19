// Stable placement identities, independent of original library filenames.
export const photoSlots = { about: { portrait: 1, everyday: 2, nextChapter: 3 } } as const;

export const photoSlotNames: Record<number, string> = {
	[photoSlots.about.portrait]: 'about-portrait',
	[photoSlots.about.everyday]: 'about-everyday',
	[photoSlots.about.nextChapter]: 'about-next-chapter'
};
