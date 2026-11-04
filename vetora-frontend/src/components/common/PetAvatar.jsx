import React from 'react';
import { FaPaw } from 'react-icons/fa';

// Pet photo with a paw-icon fallback (used in lists and tables)
const PetAvatar = ({ src, name, className = 'w-9 h-9', rounded = 'rounded-lg' }) =>
  src && !String(src).startsWith('default-') ? (
    <img src={src} alt={name || 'Pet'} className={`${className} ${rounded} object-cover shrink-0`} />
  ) : (
    <span className={`${className} ${rounded} bg-primary-100 text-primary-600 flex items-center justify-center shrink-0`}>
      <FaPaw className="text-sm" />
    </span>
  );

export default PetAvatar;

