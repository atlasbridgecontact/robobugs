import React from 'react';
import {
  Apple,
  Droplet,
  Feather,
  Leaf,
  Magnet,
  Shield,
  Snowflake,
  Sun,
  Wrench,
  Zap,
} from 'lucide-react';
import { TraitIconName } from '../types/game';

interface TraitIconProps {
  name: TraitIconName;
  className?: string;
}

export const TraitIcon: React.FC<TraitIconProps> = ({
  name,
  className = 'w-4 h-4',
}) => {
  switch (name) {
    case 'sun':
      return <Sun className={className} />;
    case 'leaf':
      return <Leaf className={className} />;
    case 'snowflake':
      return <Snowflake className={className} />;
    case 'apple':
      return <Apple className={className} />;
    case 'wrench':
      return <Wrench className={className} />;
    case 'zap':
      return <Zap className={className} />;
    case 'feather':
      return <Feather className={className} />;
    case 'shield':
      return <Shield className={className} />;
    case 'magnet':
      return <Magnet className={className} />;
    case 'droplet':
      return <Droplet className={className} />;
  }
};
