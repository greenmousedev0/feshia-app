import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Image } from 'expo-image'
import { ImagePlus, Trash2, Upload, X } from 'lucide-react-native'
import {
  Alert,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { extract_message } from '@/api/client'
import type { BlogPost } from '@/api/types'
import {
  uploadMediaFile,
  uploadMediaFilesSettled,
  type UploadFileInput,
} from '@/api/uploadsApi'
import { FormInput } from '@/components/forms/FormInput'
import { FormTextArea } from '@/components/forms/FormTextArea'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { FormField } from '@/components/ui/FormField'
import { colors, radii } from '@/theme/tokens'

const MIN_TAP = Platform.OS === 'android' ? 48 : 44

const blogSchema = z.object({
  title: z.string().trim().min(4, 'Article title is required'),
  category: z.string().trim().min(2, 'Category is required'),
  excerpt: z.string().optional(),
  content: z
    .string()
    .trim()
    .min(20, 'Write at least 20 characters for your story'),
  coverImage: z.string().optional(),
})

export type StudentBlogFormValues = z.infer<typeof blogSchema> & {
  images: string[]
}

async function pickImageFiles(multiple: boolean): Promise<UploadFileInput[]> {
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    return new Promise((resolve) => {
      const input = document.createElement('input')
      input.type = 'file'
      input.multiple = multiple
      input.accept = 'image/*'
      input.onchange = () => {
        const list = input.files ? Array.from(input.files) : []
        resolve(list)
      }
      input.click()
    })
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const imagePicker = require('expo-image-picker') as {
      requestMediaLibraryPermissionsAsync?: () => Promise<{ granted: boolean }>
      launchImageLibraryAsync?: (opts?: {
        allowsMultipleSelection?: boolean
        mediaTypes?: string[]
        quality?: number
      }) => Promise<{
        canceled: boolean
        assets?: {
          uri: string
          fileName?: string | null
          mimeType?: string | null
          fileSize?: number | null
        }[]
      }>
    }

    if (imagePicker?.launchImageLibraryAsync) {
      if (imagePicker.requestMediaLibraryPermissionsAsync) {
        const perm = await imagePicker.requestMediaLibraryPermissionsAsync()
        if (!perm.granted) {
          Alert.alert(
            'Permission Required',
            'Please allow photo library access to upload blog images.',
          )
          return []
        }
      }

      const result = await imagePicker.launchImageLibraryAsync({
        allowsMultipleSelection: multiple,
        quality: 0.85,
      })
      if (result.canceled || !result.assets) return []
      return result.assets.map((asset, idx) => ({
        uri: asset.uri,
        name: asset.fileName || `blog-image-${Date.now()}-${idx + 1}.jpg`,
        type: asset.mimeType ?? 'image/jpeg',
        size: asset.fileSize ?? undefined,
      }))
    }
  } catch {
    // Fall through if expo-image-picker is not installed in the build
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const docPicker = require('expo-document-picker') as {
      getDocumentAsync?: (opts?: {
        multiple?: boolean
        type?: string
        copyToCacheDirectory?: boolean
      }) => Promise<{
        canceled: boolean
        assets?: {
          uri: string
          name: string
          mimeType?: string
          size?: number
        }[]
      }>
    }
    if (docPicker?.getDocumentAsync) {
      const result = await docPicker.getDocumentAsync({
        multiple,
        type: 'image/*',
        copyToCacheDirectory: true,
      })
      if (result.canceled || !result.assets) return []
      return result.assets.map((asset) => ({
        uri: asset.uri,
        name: asset.name,
        type: asset.mimeType ?? 'image/jpeg',
        size: asset.size,
      }))
    }
  } catch {
    // Fall through
  }

  Alert.alert(
    'Image Picker Unavailable',
    'Image picking is not available in this build. You can paste an image URL instead.',
  )
  return []
}

export function StudentBlogForm({
  editingPost,
  isPending,
  onCancelEdit,
  onSubmit,
}: {
  editingPost?: BlogPost | null
  isPending: boolean
  onCancelEdit?: () => void
  onSubmit: (values: StudentBlogFormValues) => Promise<void>
}) {
  const [images, setImages] = useState<string[]>([])
  const [galleryUrlInput, setGalleryUrlInput] = useState('')
  const [isUploadingCover, setIsUploadingCover] = useState(false)
  const [isUploadingGallery, setIsUploadingGallery] = useState(false)

  const form = useForm<z.infer<typeof blogSchema>>({
    resolver: zodResolver(blogSchema),
    defaultValues: {
      title: '',
      category: 'Student Life',
      excerpt: '',
      content: '',
      coverImage: '',
    },
  })

  useEffect(() => {
    if (editingPost) {
      form.reset({
        title: editingPost.title,
        category: editingPost.category || 'Student Life',
        excerpt: editingPost.excerpt ?? '',
        content: editingPost.content ?? '',
        coverImage: editingPost.coverImage ?? '',
      })
      setImages(editingPost.images ?? [])
    } else {
      form.reset({
        title: '',
        category: 'Student Life',
        excerpt: '',
        content: '',
        coverImage: '',
      })
      setImages([])
    }
    setGalleryUrlInput('')
  }, [editingPost, form])

  const coverImageValue = form.watch('coverImage') ?? ''

  const handleUploadCover = async () => {
    const picked = await pickImageFiles(false)
    const file = picked[0]
    if (!file) return

    setIsUploadingCover(true)
    try {
      const uploaded = await uploadMediaFile(file, {
        folder: 'blogs',
        resourceType: 'image',
      })
      form.setValue('coverImage', uploaded.secure_url || uploaded.url, {
        shouldDirty: true,
      })
    } catch (err) {
      Alert.alert(
        'Cover Upload Failed',
        extract_message(err, 'Unable to upload cover image.'),
      )
    } finally {
      setIsUploadingCover(false)
    }
  }

  const handleUploadGallery = async () => {
    const picked = await pickImageFiles(true)
    if (picked.length === 0) return

    setIsUploadingGallery(true)
    try {
      const settled = await uploadMediaFilesSettled(picked, {
        folder: 'blogs',
        resourceType: 'image',
      })
      const urls: string[] = []
      let failedCount = 0
      for (const item of settled) {
        if (item.status === 'fulfilled') {
          const url = (item.value.secure_url || item.value.url || '').trim()
          if (url) urls.push(url)
        } else {
          failedCount += 1
        }
      }
      if (urls.length > 0) {
        setImages((prev) => [...prev, ...urls])
      }
      if (failedCount > 0) {
        Alert.alert(
          'Partial Upload',
          `${failedCount} image(s) failed to upload. Please retry.`,
        )
      }
    } catch (err) {
      Alert.alert(
        'Gallery Upload Failed',
        extract_message(err, 'Unable to upload gallery images.'),
      )
    } finally {
      setIsUploadingGallery(false)
    }
  }

  const handleAddGalleryUrl = () => {
    const trimmed = galleryUrlInput.trim()
    if (!trimmed) return
    setImages((prev) => [...prev, trimmed])
    setGalleryUrlInput('')
  }

  const handleRemoveGalleryImage = (index: number) => {
    setImages((prev) => prev.filter((_, i) => i !== index))
  }

  const handleSubmitForm = form.handleSubmit(async (values) => {
    const cleanedImages = images.map((u) => u.trim()).filter(Boolean)
    await onSubmit({
      ...values,
      coverImage: values.coverImage?.trim() || undefined,
      images: cleanedImages,
    })
    if (!editingPost) {
      form.reset({
        title: '',
        category: 'Student Life',
        excerpt: '',
        content: '',
        coverImage: '',
      })
      setImages([])
      setGalleryUrlInput('')
    }
  })

  const busy = isPending || isUploadingCover || isUploadingGallery

  return (
    <Card>
      <CardHeader>
        <View style={styles.headerRow}>
          <CardTitle>
            {editingPost ? 'Edit Your Story' : 'Write a Study Abroad Story'}
          </CardTitle>
          {editingPost && onCancelEdit ? (
            <Button
              size="sm"
              variant="ghost"
              style={styles.touchBtn}
              disabled={busy}
              accessibilityLabel="Cancel editing blog post"
              onPress={onCancelEdit}
            >
              Cancel Edit
            </Button>
          ) : null}
        </View>
      </CardHeader>
      <CardContent style={styles.form}>
        <FormInput
          control={form.control}
          name="title"
          label="Article Title"
          required
          placeholder="e.g. Preparing My UK CAS & Visa Interview"
        />
        <FormInput control={form.control} name="category" label="Category" required />
        <FormInput
          control={form.control}
          name="excerpt"
          label="Short Excerpt"
          placeholder="One-sentence summary..."
        />
        <FormTextArea
          control={form.control}
          name="content"
          label="Story Content"
          required
          placeholder="Share your experience..."
        />

        <FormField label="Cover Image (Optional)">
          <View style={styles.mediaBlock}>
            <FormInput
              control={form.control}
              name="coverImage"
              label=""
              placeholder="Paste cover image URL or upload below..."
            />
            <View style={styles.mediaActions}>
              <Button
                size="sm"
                variant="outline"
                style={[styles.flexBtn, styles.touchBtn]}
                loading={isUploadingCover}
                disabled={busy}
                accessibilityLabel="Upload blog cover image"
                onPress={handleUploadCover}
              >
                <Upload size={15} color={colors.foreground} />
                Upload Cover
              </Button>
              {coverImageValue.trim().length > 0 ? (
                <Button
                  size="sm"
                  variant="ghost"
                  style={styles.touchBtn}
                  disabled={busy}
                  accessibilityLabel="Clear cover image"
                  onPress={() => form.setValue('coverImage', '')}
                >
                  <X size={15} color={colors.mutedForeground} />
                  Clear
                </Button>
              ) : null}
            </View>
            {coverImageValue.trim().length > 0 ? (
              <Image
                source={{ uri: coverImageValue.trim() }}
                style={styles.coverPreview}
                contentFit="cover"
                accessibilityLabel="Cover image preview"
              />
            ) : null}
          </View>
        </FormField>

        <FormField label="Gallery Images (Optional)">
          <View style={styles.mediaBlock}>
            <View style={styles.urlAddRow}>
              <TextInput
                value={galleryUrlInput}
                onChangeText={setGalleryUrlInput}
                placeholder="Paste image URL..."
                placeholderTextColor={colors.mutedForeground}
                accessibilityLabel="Gallery image URL"
                style={styles.urlInput}
              />
              <Button
                size="sm"
                variant="outline"
                style={styles.touchBtn}
                disabled={busy || !galleryUrlInput.trim()}
                accessibilityLabel="Add gallery image URL"
                onPress={handleAddGalleryUrl}
              >
                Add
              </Button>
            </View>
            <Button
              size="sm"
              variant="outline"
              style={styles.touchBtn}
              loading={isUploadingGallery}
              disabled={busy}
              accessibilityLabel="Upload gallery images"
              onPress={handleUploadGallery}
            >
              <ImagePlus size={15} color={colors.foreground} />
              Upload Gallery Images
            </Button>

            {images.length > 0 ? (
              <View style={styles.galleryGrid}>
                {images.map((url, idx) => (
                  <View key={`${url}-${idx}`} style={styles.galleryItem}>
                    <Image
                      source={{ uri: url }}
                      style={styles.galleryThumb}
                      contentFit="cover"
                      accessibilityLabel={`Gallery image ${idx + 1}`}
                    />
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Remove gallery image ${idx + 1}`}
                      style={({ pressed }) => [
                        styles.removeGalleryBtn,
                        pressed && styles.pressed,
                      ]}
                      onPress={() => handleRemoveGalleryImage(idx)}
                      hitSlop={6}
                    >
                      <Trash2 size={14} color={colors.destructive} />
                    </Pressable>
                  </View>
                ))}
              </View>
            ) : (
              <Text maxFontSizeMultiplier={2} style={styles.helperText}>
                No gallery images added yet.
              </Text>
            )}
          </View>
        </FormField>

        <View style={styles.actions}>
          {editingPost && onCancelEdit ? (
            <Button
              variant="outline"
              style={[styles.flexBtn, styles.touchBtn]}
              disabled={busy}
              accessibilityLabel="Discard changes"
              onPress={onCancelEdit}
            >
              Cancel
            </Button>
          ) : null}
          <Button
            variant="accent"
            style={[styles.flexBtn, styles.touchBtn]}
            loading={isPending}
            disabled={busy}
            accessibilityLabel={
              editingPost
                ? 'Save changes to blog post'
                : 'Submit story for editorial review'
            }
            onPress={() => handleSubmitForm()}
          >
            {editingPost ? 'Save Changes' : 'Submit Story'}
          </Button>
        </View>
      </CardContent>
    </Card>
  )
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  form: { gap: 12 },
  mediaBlock: { gap: 8 },
  mediaActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  coverPreview: {
    width: '100%',
    height: 150,
    borderRadius: radii.md,
    backgroundColor: colors.muted,
  },
  urlAddRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  urlInput: {
    flex: 1,
    minHeight: MIN_TAP,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.input,
    backgroundColor: colors.card,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13.5,
    color: colors.foreground,
  },
  galleryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  galleryItem: {
    position: 'relative',
    width: 78,
    height: 78,
    borderRadius: radii.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  galleryThumb: {
    width: '100%',
    height: '100%',
    backgroundColor: colors.muted,
  },
  removeGalleryBtn: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 26,
    height: 26,
    borderRadius: radii.full,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  helperText: {
    fontSize: 12.5,
    color: colors.mutedForeground,
  },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 },
  flexBtn: { flex: 1, minWidth: 130 },
  touchBtn: { minHeight: MIN_TAP },
  pressed: { opacity: 0.85 },
})

