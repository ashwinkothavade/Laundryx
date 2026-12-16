import { Image } from '@chakra-ui/react';
import PropTypes from 'prop-types';
import React from 'react';

// Clothing types are free text set by each launderer, so the artwork is chosen
// by keyword. Order matters: "t-shirt" must win over "shirt" and "jeans" over
// "pant". A type with no match simply shows no icon rather than a wrong one.
const ICONS = [
  [/bed ?sheet|blanket|quilt|comforter|duvet|towel/, 'blanket.png'],
  [/t-?shirt|tee\b/, 'tshirt.png'],
  [/jeans|denim/, 'jeans.svg'],
  [/trouser|pant|chino/, 'pant.png'],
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
  if (!src) return null;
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
