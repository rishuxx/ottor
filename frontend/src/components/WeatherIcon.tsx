/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  Sun,
  CloudSun,
  CloudRain,
  CloudLightning,
  Snowflake,
  CloudFog,
  Cloud,
  LucideProps,
} from 'lucide-react';

interface WeatherIconProps extends LucideProps {
  condition?: string | null;
}

export const WeatherIcon: React.FC<WeatherIconProps> = ({
  condition = '',
  className,
  strokeWidth = 2,
  ...props
}) => {
  const c = (condition || '').toLowerCase();
  if (c.includes('thunder') || c.includes('storm')) {
    return <CloudLightning className={className} strokeWidth={strokeWidth} {...props} />;
  }
  if (c.includes('drizzle') || c.includes('rain') || c.includes('shower')) {
    return <CloudRain className={className} strokeWidth={strokeWidth} {...props} />;
  }
  if (c.includes('snow') || c.includes('ice') || c.includes('cold')) {
    return <Snowflake className={className} strokeWidth={strokeWidth} {...props} />;
  }
  if (c.includes('fog') || c.includes('mist') || c.includes('haze')) {
    return <CloudFog className={className} strokeWidth={strokeWidth} {...props} />;
  }
  if (c.includes('cloud') || c.includes('overcast')) {
    return <CloudSun className={className} strokeWidth={strokeWidth} {...props} />;
  }
  return <Sun className={className} strokeWidth={strokeWidth} {...props} />;
};
