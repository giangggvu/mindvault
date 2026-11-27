import { ScrollView, StyleSheet, Text } from 'react-native';

import { Card } from '@/components/ui';
import { colors, font, spacing } from '@/theme';

export default function SupportScreen() {
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Card>
        <Text style={font.heading}>MindVault không phải công cụ y tế</Text>
        <Text style={font.body}>
          Gợi ý cảm xúc trong app do một mô hình máy học đơn giản đưa ra và có thể sai. App không
          chẩn đoán, không đánh giá sức khoẻ tinh thần, và không thay thế cho bác sĩ hay chuyên gia
          tâm lý.
        </Text>
      </Card>

      <Card>
        <Text style={font.heading}>Nếu bạn đang thấy nặng nề</Text>
        <Text style={font.body}>
          Những cảm xúc khó chịu kéo dài không phải điều bạn phải chịu một mình. Hãy thử nói chuyện
          với một người bạn tin tưởng: người thân, bạn bè, thầy cô, đồng nghiệp.
        </Text>
        <Text style={font.body}>
          Nếu cảm xúc ảnh hưởng tới giấc ngủ, việc học, công việc hay các mối quan hệ của bạn trong
          nhiều tuần, hãy tìm đến chuyên gia tâm lý, bác sĩ, hoặc phòng tư vấn tâm lý của trường hay
          nơi làm việc.
        </Text>
      </Card>

      <Card style={styles.urgent}>
        <Text style={font.heading}>Khi khẩn cấp</Text>
        <Text style={font.body}>
          Nếu bạn hoặc ai đó đang gặp nguy hiểm, hãy gọi ngay 115 (cấp cứu) hoặc đến cơ sở y tế gần
          nhất, và báo cho một người ở gần bạn.
        </Text>
      </Card>

      <Text style={[font.small, styles.note]}>
        Viết nhật ký là một cách để hiểu mình hơn. Cảm ơn bạn đã dành thời gian cho bản thân.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.lg, backgroundColor: colors.background },
  urgent: { borderColor: '#F3C9C6', backgroundColor: '#FFF7F6' },
  note: { textAlign: 'center' },
});
