import { Stack } from 'expo-router'
import { RoleGuard } from '@/components/shared/RoleGuard'
import { colors } from '@/theme/tokens'

export default function WorkspaceLayout() {
  return (
    <RoleGuard
      allowedRoles={[
        'REGISTERED_STUDENT',
        'CUSTOMER_REP',
        'APPLICATION_ADMIN',
        'ARTICLE_ADMIN',
        'SUPER_ADMIN',
      ]}
    >
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      />
    </RoleGuard>
  )
}
