import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useRouter } from 'expo-router'
import { Alert, Platform, StyleSheet, Text, View } from 'react-native'
import { extract_message } from '@/api/client'
import { useUpdateAccountProfile } from '@/api/notificationsApi'
import { useStudentProfile, useUpdateStudentProfile } from '@/api/studentApi'
import type { UserRole } from '@/api/types'
import { FormInput } from '@/components/forms/FormInput'
import { KeyboardAwareScreen } from '@/components/layout/KeyboardAwareScreen'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { EmptyState, LoadingState, ScreenHeader } from '@/components/ui/StateViews'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { useAuth } from '@/store/authStore'
import { colors, radii } from '@/theme/tokens'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

const profileSchema = z
  .object({
    name: z.string().trim().min(2, 'Name is required'),
    email: z.string().email(),
    phone: z
      .string()
      .trim()
      .refine(
        (val) => val.length === 0 || val.length >= 6,
        'Phone number must be at least 6 characters',
      ),
    educationLevel: z.string().optional(),
    studyInterest: z.string().optional(),
    currentPassword: z.string().optional(),
    newPassword: z.string().optional(),
    confirmPassword: z.string().optional(),
  })
  .superRefine((values, ctx) => {
    const current = values.currentPassword?.trim() ?? ''
    const next = values.newPassword?.trim() ?? ''
    const confirm = values.confirmPassword?.trim() ?? ''
    const wantsPasswordChange =
      current.length > 0 || next.length > 0 || confirm.length > 0

    if (!wantsPasswordChange) return

    if (current.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['currentPassword'],
        message: 'Enter your current password to set a new one.',
      })
    }
    if (next.length < 8) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['newPassword'],
        message: 'New password must be at least 8 characters.',
      })
    }
    if (confirm !== next) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['confirmPassword'],
        message: 'Passwords do not match.',
      })
    }
  })

type ProfileValues = z.infer<typeof profileSchema>

function formatRoleLabel(role: UserRole): string {
  switch (role) {
    case 'REGISTERED_STUDENT':
      return 'Registered Student'
    case 'CUSTOMER_REP':
      return 'Customer Representative'
    case 'APPLICATION_ADMIN':
      return 'Application Admin'
    case 'ARTICLE_ADMIN':
      return 'Article Admin'
    case 'SUPER_ADMIN':
      return 'Super Admin'
  }
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'F'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export default function WorkspaceProfileScreen() {
  const router = useRouter()
  const { user, setSession } = useAuth()
  const isStudent = user?.role === 'REGISTERED_STUDENT'
  const accountMutation = useUpdateAccountProfile()
  const studentProfileQuery = useStudentProfile(isStudent ? user.id : '')
  const studentMutation = useUpdateStudentProfile(user?.id ?? '')

  const form = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: user?.name ?? '',
      email: user?.email ?? '',
      phone: user?.phone ?? '',
      educationLevel: '',
      studyInterest: '',
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  })

  useEffect(() => {
    if (user) {
      form.reset({
        name: user.name,
        email: user.email,
        phone: user.phone ?? '',
        educationLevel: studentProfileQuery.data?.profile?.educationLevel ?? '',
        studyInterest: studentProfileQuery.data?.profile?.studyInterest ?? '',
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      })
    }
  }, [user, studentProfileQuery.data, form])

  const onSave = async (values: ProfileValues) => {
    if (!user) return
    try {
      const trimmedCurrentPassword = values.currentPassword?.trim() ?? ''
      const trimmedNewPassword = values.newPassword?.trim() ?? ''

      const updated = await accountMutation.mutateAsync({
        userId: user.id,
        name: values.name.trim(),
        phone: values.phone.trim(),
        ...(trimmedCurrentPassword.length > 0 && trimmedNewPassword.length > 0
          ? {
              currentPassword: trimmedCurrentPassword,
              newPassword: trimmedNewPassword,
            }
          : {}),
      })

      if (isStudent) {
        await studentMutation.mutateAsync({
          name: values.name.trim(),
          phone: values.phone.trim(),
          educationLevel: values.educationLevel?.trim() ?? '',
          studyInterest: values.studyInterest?.trim() ?? '',
        })
      }

      await setSession(updated)
      form.setValue('currentPassword', '')
      form.setValue('newPassword', '')
      form.setValue('confirmPassword', '')
      Alert.alert('Saved', 'Your profile details have been updated.')
    } catch (err) {
      Alert.alert('Error', extract_message(err, 'Could not update profile'))
    }
  }

  return (
    <KeyboardAwareScreen>
      <ScreenHeader
        title="Account Profile"
        description="Manage your contact details and account preferences."
        showBack
      />

      {!user ? (
        <EmptyState
          title="Sign In Required"
          description="Sign in to view and update your FESHIA account profile."
          action={
            <Button
              variant="accent"
              size="sm"
              style={styles.touchBtn}
              accessibilityLabel="Go to sign in"
              onPress={() => router.replace('/auth/login')}
            >
              Go to Sign In
            </Button>
          }
        />
      ) : (
        <>
          <Card>
            <CardContent style={styles.identityContent}>
              <View style={styles.avatarCircle}>
                <Text maxFontSizeMultiplier={2} style={styles.avatarText}>
                  {getInitials(user.name)}
                </Text>
              </View>
              <View style={styles.identityBody}>
                <Text maxFontSizeMultiplier={2} style={styles.identityName}>
                  {user.name}
                </Text>
                <Text maxFontSizeMultiplier={2} style={styles.identityEmail}>
                  {user.email}
                </Text>
                <View style={styles.badgeRow}>
                  <Badge variant="secondary">{formatRoleLabel(user.role)}</Badge>
                  <StatusBadge status={user.status} />
                </View>
              </View>
            </CardContent>
          </Card>

          {isStudent && studentProfileQuery.isLoading ? (
            <LoadingState label="Loading study preferences..." />
          ) : isStudent && studentProfileQuery.isError ? (
            <EmptyState
              title="Study Preferences Unavailable"
              description="We could not load your saved education profile. You can retry or still update your contact details."
              action={
                <Button
                  size="sm"
                  variant="outline"
                  style={styles.touchBtn}
                  accessibilityLabel="Retry loading study profile"
                  onPress={() => studentProfileQuery.refetch()}
                >
                  Retry Study Profile
                </Button>
              }
            />
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>Personal Details</CardTitle>
            </CardHeader>
            <CardContent style={styles.form}>
              <FormInput control={form.control} name="name" label="Full Name" required />
              <FormInput
                control={form.control}
                name="email"
                label="Email Address"
                editable={false}
                hint="Account email is managed by FESHIA and cannot be changed here."
              />
              <FormInput
                control={form.control}
                name="phone"
                label="Phone Number"
                keyboardType="phone-pad"
                placeholder="+234 800 000 0000"
              />

              {isStudent ? (
                <>
                  <FormInput
                    control={form.control}
                    name="educationLevel"
                    label="Education Level"
                    placeholder="e.g. Bachelor's Degree"
                  />
                  <FormInput
                    control={form.control}
                    name="studyInterest"
                    label="Study Interest"
                    placeholder="e.g. MSc Data Science"
                  />
                </>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Change Password (Optional)</CardTitle>
            </CardHeader>
            <CardContent style={styles.form}>
              <Text maxFontSizeMultiplier={2} style={styles.sectionHint}>
                Leave these fields blank unless you want to update your account password.
              </Text>
              <FormInput
                control={form.control}
                name="currentPassword"
                label="Current Password"
                secureTextEntry
                autoCapitalize="none"
                placeholder="Enter current password"
              />
              <FormInput
                control={form.control}
                name="newPassword"
                label="New Password"
                secureTextEntry
                autoCapitalize="none"
                placeholder="At least 8 characters"
              />
              <FormInput
                control={form.control}
                name="confirmPassword"
                label="Confirm New Password"
                secureTextEntry
                autoCapitalize="none"
                placeholder="Re-enter new password"
              />

              <Button
                variant="accent"
                style={styles.touchBtn}
                loading={accountMutation.isPending || studentMutation.isPending}
                accessibilityLabel="Save account profile changes"
                onPress={() => form.handleSubmit(onSave)()}
              >
                Save Changes
              </Button>
            </CardContent>
          </Card>
        </>
      )}
    </KeyboardAwareScreen>
  )
}

const styles = StyleSheet.create({
  touchBtn: { minHeight: MIN_TAP },
  identityContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 14,
    paddingTop: 18,
  },
  avatarCircle: {
    width: 48,
    height: 48,
    borderRadius: radii.full,
    backgroundColor: colors.secondary,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.secondaryForeground,
  },
  identityBody: {
    flex: 1,
    minWidth: 180,
    gap: 4,
  },
  identityName: {
    fontSize: 16.5,
    fontWeight: '800',
    color: colors.foreground,
    lineHeight: 22,
  },
  identityEmail: {
    fontSize: 13,
    color: colors.mutedForeground,
    lineHeight: 18,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  form: { gap: 14 },
  sectionHint: {
    fontSize: 13,
    lineHeight: 18.5,
    color: colors.mutedForeground,
  },
})
