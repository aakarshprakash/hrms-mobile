import { View } from 'react-native'
import { PayslipList } from '@/components/PayslipList'
import { colors } from '@/theme'

/** My payslips as a pushed screen, for people whose tab bar has Team instead of Pay. */
export default function PayslipsScreen() {
  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <PayslipList />
    </View>
  )
}
