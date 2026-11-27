/** The 7 UIT-VSMEC emotions. Order matches the model's probability output. */
export const EMOTIONS = [
  'enjoyment',
  'sadness',
  'anger',
  'fear',
  'disgust',
  'surprise',
  'other',
] as const;

export type Emotion = (typeof EMOTIONS)[number];

export const EMOTION_INFO: Record<Emotion, { label: string; emoji: string; color: string }> = {
  enjoyment: { label: 'Vui', emoji: '😊', color: '#F5B841' },
  sadness: { label: 'Buồn', emoji: '😢', color: '#5B8DEF' },
  anger: { label: 'Giận', emoji: '😠', color: '#E2554F' },
  fear: { label: 'Sợ', emoji: '😨', color: '#8E6CD9' },
  disgust: { label: 'Ghê sợ', emoji: '🤢', color: '#4FA36C' },
  surprise: { label: 'Ngạc nhiên', emoji: '😮', color: '#F08A4B' },
  other: { label: 'Khác', emoji: '🙂', color: '#9AA3AF' },
};

export function isEmotion(value: unknown): value is Emotion {
  return typeof value === 'string' && (EMOTIONS as readonly string[]).includes(value);
}
