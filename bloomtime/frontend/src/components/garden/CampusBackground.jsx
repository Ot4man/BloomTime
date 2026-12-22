import {
  CAMPUS_ASPECT_HEIGHT,
  CAMPUS_ASPECT_WIDTH,
  CAMPUS_IMAGE_PATH,
} from '../../utils/campusGarden';

export function CampusBackground() {
  return (
    <img
      src={CAMPUS_IMAGE_PATH}
      width={CAMPUS_ASPECT_WIDTH}
      height={CAMPUS_ASPECT_HEIGHT}
      alt="Isometric illustration of the YouCode Youssoufia campus with astronaut mural, glass tower, and surrounding green lawns"
      draggable={false}
      className="pointer-events-none block h-full w-full select-none object-contain"
    />
  );
}
