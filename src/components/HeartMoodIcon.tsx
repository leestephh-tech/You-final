import { HeartMood } from '../core/heartMood';
import { YOU_HEART_RED } from '../theme/palettes';

interface HeartMoodIconProps {
  mood: HeartMood;
  size?: number;
  className?: string;
}

const HEART_PATH =
  'M54,84 C54,84 22,63.5 22,41.5 C22,30.7 30.6,22 41.2,22 C47.3,22 51.6,25.1 54,29.1 C56.4,25.1 60.7,22 66.8,22 C77.4,22 86,30.7 86,41.5 C86,63.5 54,84 54,84 Z';

/**
 * Exact SVG ports of Android vector drawables:
 * ic_heart_smile.xml, ic_heart_annoyed.xml, ic_heart_angry.xml,
 * ic_heart_sad.xml, ic_heart_sleep.xml.
 */
export function HeartMoodIcon({ mood, size = 26, className = '' }: HeartMoodIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 108 108"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Cœur You"
    >
      <path d={HEART_PATH} fill={YOU_HEART_RED} />

      {(mood === HeartMood.SMILE || mood === HeartMood.OPENED) && (
        <>
          <path
            d="M37,44 Q42,38 47,44"
            stroke="#FFFFFF"
            strokeWidth="3.6"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M61,44 Q66,38 71,44"
            stroke="#FFFFFF"
            strokeWidth="3.6"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M42,54 Q54,66 66,54"
            stroke="#FFFFFF"
            strokeWidth="3.8"
            strokeLinecap="round"
            fill="none"
          />
        </>
      )}

      {mood === HeartMood.ANNOYED && (
        <>
          <path d="M36,39 L47,40.5" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M72,39 L61,40.5" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="42" cy="46" r="3.2" fill="#FFFFFF" />
          <circle cx="66" cy="46" r="3.2" fill="#FFFFFF" />
          <path d="M44,58 L64,58" stroke="#FFFFFF" strokeWidth="3.6" strokeLinecap="round" />
        </>
      )}

      {mood === HeartMood.ANGRY && (
        <>
          <path d="M35,36 L48,43" stroke="#FFFFFF" strokeWidth="3.8" strokeLinecap="round" />
          <path d="M73,36 L60,43" stroke="#FFFFFF" strokeWidth="3.8" strokeLinecap="round" />
          <circle cx="42.5" cy="47.5" r="3.2" fill="#FFFFFF" />
          <circle cx="65.5" cy="47.5" r="3.2" fill="#FFFFFF" />
          <path
            d="M42,61 Q54,52 66,61"
            stroke="#FFFFFF"
            strokeWidth="3.8"
            strokeLinecap="round"
            fill="none"
          />
        </>
      )}

      {mood === HeartMood.SAD_RED_ALERT && (
        <>
          <path d="M35,42 L47,36.5" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M73,42 L61,36.5" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="42" cy="47.5" r="3.2" fill="#FFFFFF" />
          <circle cx="66" cy="47.5" r="3.2" fill="#FFFFFF" />
          <path
            d="M69,52 C69,52 72.5,56.5 72.5,58.8 C72.5,60.7 70.9,62.2 69,62.2 C67.1,62.2 65.5,60.7 65.5,58.8 C65.5,56.5 69,52 69,52 Z"
            fill="#FFE4E9"
          />
          <path
            d="M43,63 Q54,53 65,63"
            stroke="#FFFFFF"
            strokeWidth="3.6"
            strokeLinecap="round"
            fill="none"
          />
        </>
      )}

      {mood === HeartMood.SLEEP && (
        <>
          <path
            d="M37,45 Q42,50 47,45"
            stroke="#FFFFFF"
            strokeWidth="3.4"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M61,45 Q66,50 71,45"
            stroke="#FFFFFF"
            strokeWidth="3.4"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M48,57 Q54,61 60,57"
            stroke="#FFFFFF"
            strokeWidth="3.2"
            strokeLinecap="round"
            fill="none"
          />
        </>
      )}
    </svg>
  );
}

/**
 * Exact port of ic_you_heart.xml used in the splash/loading state.
 */
export function YouHeartLogo({ size = 34, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="You"
    >
      <path
        fill={YOU_HEART_RED}
        d="M12,21.35l-1.45,-1.32C5.4,15.36 2,12.28 2,8.5 2,5.42 4.42,3 7.5,3c1.74,0 3.41,0.81 4.5,2.09C13.09,3.81 14.76,3 16.5,3 19.58,3 22,5.42 22,8.5c0,3.78 -3.4,6.86 -8.55,11.54L12,21.35z"
      />
    </svg>
  );
}
