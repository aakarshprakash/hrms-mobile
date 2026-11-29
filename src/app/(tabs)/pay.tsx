import { SafeAreaView } from 'react-native-safe-area-context'
import { PayslipList } from '@/components/PayslipList'
import { colors } from '@/theme'

/** The Pay tab (employees). Managers and admins open the same list from Me → Payslips. */
export default function PayScreen() {
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.canvas }}>
      <PayslipList title="Pay" />
    </SafeAreaView>
  )
}
