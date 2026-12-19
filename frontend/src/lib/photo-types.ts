export interface PublishedPhoto {
	src: string;
	alt: string;
	width: number;
	height: number;
	sourceId: string;
	filename: string;
	maxWidth: number;
}

export interface PhotoAssignment extends PublishedPhoto {
	real?: PublishedPhoto;
}

export interface PhotoManifest {
	version: 1;
	slots: Record<string, PhotoAssignment>;
	emptySlots?: number[];
}

export interface SourcePhoto {
	id: string;
	name: string;
	width: number;
	height: number;
	thumbnailUrl: string;
}

export interface PhotoLibrary {
	images: SourcePhoto[];
	manifest: PhotoManifest;
}
