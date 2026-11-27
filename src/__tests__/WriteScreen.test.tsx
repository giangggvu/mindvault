import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import WriteScreen from '@/app/(tabs)/index';
import { addEntry } from '@/db/entries';
import { refreshProgress } from '@/db/progress';
import type { Prediction } from '@/model/classifier';
import { type ClassifierState, StaticClassifierProvider } from '@/model/ClassifierContext';

const mockDb = {};
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockDb }));
jest.mock('expo-router', () => ({
  Link: ({ children }: { children: React.ReactNode }) => {
    const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
    return <Text>{children}</Text>;
  },
  useFocusEffect: (cb: () => void) => {
    const { useEffect } = jest.requireActual<typeof import('react')>('react');
    useEffect(cb, [cb]);
  },
}));
jest.mock('lottie-react-native', () => () => null);
jest.mock('@/db/entries', () => ({ addEntry: jest.fn().mockResolvedValue(1) }));
jest.mock('@/db/progress', () => ({ refreshProgress: jest.fn() }));

const progress = (current: number, justEarned: { id: string; title: string }[] = []) => ({
  streak: { current, longest: current, wroteToday: current > 0 },
  totalEntries: current,
  earned: justEarned.map((b) => b.id),
  justEarned: justEarned.map((b) => ({
    ...b,
    description: 'mô tả',
    icon: '✏️',
    isEarned: () => true,
  })),
});

const sad: Prediction = {
  emotion: 'sadness',
  confidence: 0.87,
  probabilities: {
    enjoyment: 0.02,
    sadness: 0.87,
    anger: 0.03,
    fear: 0.04,
    disgust: 0.01,
    surprise: 0.01,
    other: 0.02,
  },
};

async function renderWith(state: ClassifierState) {
  return render(
    <StaticClassifierProvider value={state}>
      <WriteScreen />
    </StaticClassifierProvider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(refreshProgress).mockResolvedValue(progress(0));
});

test('suggests an emotion and saves it when the user taps "Đúng"', async () => {
  const predict = jest.fn().mockResolvedValue(sad);
  jest
    .mocked(refreshProgress)
    .mockResolvedValueOnce(progress(0))
    .mockResolvedValueOnce(progress(1, [{ id: 'first-entry', title: 'Trang đầu tiên' }]));
  await renderWith({ status: 'ready', predict });

  await fireEvent.changeText(screen.getByLabelText('Nội dung nhật ký'), 'Hôm nay mưa, buồn ghê');
  await fireEvent.press(screen.getByText('Nhận diện cảm xúc'));

  expect(await screen.findByText('Độ tin cậy 87%')).toBeOnTheScreen();
  expect(predict).toHaveBeenCalledWith('Hôm nay mưa, buồn ghê');

  await fireEvent.press(screen.getByText('Đúng'));
  await waitFor(() =>
    expect(addEntry).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        text: 'Hôm nay mưa, buồn ghê',
        predicted: 'sadness',
        confidence: 0.87,
        emotion: 'sadness',
      }),
    ),
  );
  expect(await screen.findByText('Đã lưu vào nhật ký ✓')).toBeOnTheScreen();
  expect(screen.getByText('Trang đầu tiên')).toBeOnTheScreen(); // badge popup
  expect(screen.getByText('🔥 Chuỗi 1 ngày viết liên tục')).toBeOnTheScreen();
});

test('lets the user correct the label', async () => {
  await renderWith({ status: 'ready', predict: jest.fn().mockResolvedValue(sad) });

  await fireEvent.changeText(screen.getByLabelText('Nội dung nhật ký'), 'Tức ghê');
  await fireEvent.press(screen.getByText('Nhận diện cảm xúc'));
  await fireEvent.press(await screen.findByText('Chọn khác'));
  await fireEvent.press(screen.getByLabelText('Giận'));

  await waitFor(() =>
    expect(addEntry).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ predicted: 'sadness', emotion: 'anger' }),
    ),
  );
});

test('the analyse button is disabled until there is text', async () => {
  await renderWith({ status: 'ready', predict: jest.fn() });
  expect(screen.getByRole('button', { name: 'Nhận diện cảm xúc' })).toBeDisabled();
});

test('falls back to manual choice when the model fails to load', async () => {
  await renderWith({ status: 'error', message: 'boom' });
  await fireEvent.changeText(screen.getByLabelText('Nội dung nhật ký'), 'Một ngày bình thường');
  expect(screen.queryByText('Nhận diện cảm xúc')).toBeNull();
  await fireEvent.press(screen.getByLabelText('Khác'));
  await waitFor(() =>
    expect(addEntry).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ predicted: null, emotion: 'other' }),
    ),
  );
});
