import { Icon, Image } from '@chakra-ui/react';
import PropTypes from 'prop-types';
import React from 'react';
import { MdOutlineCheckroom } from 'react-icons/md';

// Clothing types are free text set by each launderer, so the artwork is chosen
// by keyword. Order matters: "t-shirt" must win over "shirt" and "jeans" over
// "pant". A type with no match (a saree, say) gets a neutral hanger rather than
// a wrong picture, and rather than no icon, which pushed that row's text out of
// line with every other row.
const ICONS = [
  [/bed ?sheet|blanket|quilt|comforter|duvet|towel/, 'blanket.png'],
  [/t-?shirt|tee\b/, 'tshirt.png'],
  [/jeans|denim/, 'jeans.svg'],
  [/trouser|pant|chino|shorts?\b/, 'pant.png'],
  [/jacket|coat|blazer|hoodie|sweater|jumper/, 'jacket.png'],
  [/suit/, 'suit.svg'],
  [/shirt|kurta|blouse/, 'shirt.png'],
];

export const clothingIconFor = (name) => {
  const key = String(name || '').toLowerCase();
  const hit = ICONS.find(([re]) => re.test(key));
  return hit ? `/assets/${hit[1]}` : null;
};

function ClothingIcon({ name, size }) {
  const src = clothingIconFor(name);
  if (!src) {
    return (
      <Icon
        as={MdOutlineCheckroom}
        boxSize={size}
        color="lx.brand"
        flexShrink={0}
        aria-hidden
      />
    );
  }
  return (
    <Image
      src={src}
      alt=""
      boxSize={size}
      objectFit="contain"
      flexShrink={0}
      loading="lazy"
    />
  );
}

ClothingIcon.propTypes = {
  name: PropTypes.string,
  size: PropTypes.string,
};

ClothingIcon.defaultProps = { name: '', size: '2rem' };

export default ClothingIcon;
