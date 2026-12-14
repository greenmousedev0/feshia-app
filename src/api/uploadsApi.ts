import { useCallback, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { ApiError, USE_MOCK_DB, apiClient, delay } from './client'
import type { ActivityAttachment } from './types'

export type UploadFolder =
  | 'events'
  | 'blogs'
  | 'cms'
  | 'universities'
  | 'avatars'
  | 'documents'
  | 'general'

export type UploadResourceType = 'image' | 'raw' | 'auto'

export interface UploadSignatureRequest {
  folder?: UploadFolder
  resourceType?: UploadResourceType
}

export interface UploadSignatureResponse {
  uploadUrl: string
  cloudName: string
  apiKey: string
  timestamp: number
  signature: string
  folder: string
  resourceType: string
  params: Record<string, string | number>
}

export interface UploadedMediaResult {
  secure_url: string
  url: string
  public_id: string
  width?: number
  height?: number
  format?: string
  resource_type: string
  bytes: number
  original_filename?: string
}

export interface ReactNativeUploadFile {
  uri: string
  name: string
  type?: string
  size?: number
}

export type UploadFileInput = ReactNativeUploadFile | File | Blob

export type UploadFileStatus = 'pending' | 'uploading' | 'success' | 'error'

export interface UploadFileProgressState {
  id: string
  fileName: string
  status: UploadFileStatus
  progress: number
  result?: UploadedMediaResult
  error?: string
}

export interface UploadMediaOptions {
  folder?: UploadFolder
  resourceType?: UploadResourceType
  onProgress?: (progress: number) => void
  signal?: AbortSignal
}

export interface UploadMediaBatchOptions {
  folder?: UploadFolder
  resourceType?: UploadResourceType
  signal?: AbortSignal
  onStateChange?: (
    states: UploadFileProgressState[],
    aggregateProgress: number,
  ) => void
}

function isReactNativeFile(file: UploadFileInput): file is ReactNativeUploadFile {
  return (
    typeof file === 'object' &&
    file !== null &&
    'uri' in file &&
    typeof (file as ReactNativeUploadFile).uri === 'string'
  )
}

function getUploadFileName(file: UploadFileInput, index = 0): string {
  if (isReactNativeFile(file)) {
    return file.name || `file-${index + 1}`
  }
  if (typeof File !== 'undefined' && file instanceof File && file.name) {
    return file.name
  }
  return `file-${index + 1}`
}

function getUploadFileType(file: UploadFileInput): string | undefined {
  if (isReactNativeFile(file)) {
    return file.type || 'application/octet-stream'
  }
  if (typeof Blob !== 'undefined' && file instanceof Blob && file.type) {
    return file.type
  }
  return undefined
}

function getUploadFileSize(file: UploadFileInput): number | undefined {
  if (isReactNativeFile(file)) {
    return file.size
  }
  if (typeof Blob !== 'undefined' && file instanceof Blob) {
    return file.size
  }
  return undefined
}

function extractCloudinaryErrorMessage(
  rawText: string,
  status: number,
): string {
  if (rawText) {
    try {
      const parsed = JSON.parse(rawText) as {
        error?: { message?: unknown } | string
        message?: unknown
      }
      if (
        parsed?.error &&
        typeof parsed.error === 'object' &&
        typeof parsed.error.message === 'string' &&
        parsed.error.message.trim().length > 0
      ) {
        return parsed.error.message.trim()
      }
      if (typeof parsed?.error === 'string' && parsed.error.trim().length > 0) {
        return parsed.error.trim()
      }
      if (
        typeof parsed?.message === 'string' &&
        parsed.message.trim().length > 0
      ) {
        return parsed.message.trim()
      }
    } catch {
      if (rawText.trim().length > 0) {
        return rawText.trim()
      }
    }
  }
  return `Upload failed (${status})`
}

export async function requestUploadSignature(
  input: UploadSignatureRequest = {},
  signal?: AbortSignal,
): Promise<UploadSignatureResponse> {
  if (USE_MOCK_DB) {
    await delay(100)
    const folder = input.folder ?? 'general'
    const resourceType = input.resourceType ?? 'auto'
    return {
      uploadUrl: `https://api.cloudinary.com/v1_1/feshia-mock/${resourceType}/upload`,
      cloudName: 'feshia-mock',
      apiKey: 'mock-api-key',
      timestamp: Math.floor(Date.now() / 1000),
      signature: 'mock-signature',
      folder,
      resourceType,
      params: {
        folder,
        timestamp: Math.floor(Date.now() / 1000),
        signature: 'mock-signature',
      },
    }
  }

  const signature = await apiClient.post<UploadSignatureResponse>(
    '/uploads/signature',
    input as Record<string, unknown>,
    { signal },
  )

  if (!signature?.uploadUrl || typeof signature.uploadUrl !== 'string') {
    throw new ApiError('Upload initialization failed: missing uploadUrl.')
  }

  return signature
}

export function buildCloudinaryFormData(
  signature: UploadSignatureResponse,
  file: UploadFileInput,
): FormData {
  const formData = new FormData()
  const paramsEntries =
    signature.params && typeof signature.params === 'object'
      ? Object.entries(signature.params).filter(
          ([, value]) => value !== undefined && value !== null,
        )
      : []

  if (paramsEntries.length > 0) {
    let hasApiKey = false
    for (const [key, value] of paramsEntries) {
      if (key === 'api_key') hasApiKey = true
      formData.append(key, String(value))
    }
    if (!hasApiKey && signature.apiKey) {
      formData.append('api_key', String(signature.apiKey))
    }
  } else {
    if (signature.apiKey) {
      formData.append('api_key', String(signature.apiKey))
    }
    if (signature.timestamp !== undefined && signature.timestamp !== null) {
      formData.append('timestamp', String(signature.timestamp))
    }
    if (signature.signature) {
      formData.append('signature', String(signature.signature))
    }
    if (signature.folder) {
      formData.append('folder', String(signature.folder))
    }
  }

  // Cloudinary requires the file field to be appended last
  if (isReactNativeFile(file)) {
    formData.append('file', {
      uri: file.uri,
      name: file.name || 'upload',
      type: file.type || 'application/octet-stream',
    } as unknown as Blob)
  } else {
    formData.append('file', file)
  }

  return formData
}

function postFormToCloudinary(
  uploadUrl: string,
  formData: FormData,
  options?: {
    onProgress?: (progress: number) => void
    signal?: AbortSignal
  },
): Promise<UploadedMediaResult> {
  return new Promise<UploadedMediaResult>((resolve, reject) => {
    if (options?.signal?.aborted) {
      reject(new ApiError('Upload cancelled.', undefined, undefined, true))
      return
    }

    const xhr = new XMLHttpRequest()
    let settled = false

    const cleanup = () => {
      if (options?.signal) {
        options.signal.removeEventListener('abort', onAbort)
      }
    }

    const onAbort = () => {
      if (settled) return
      xhr.abort()
    }

    if (options?.signal) {
      options.signal.addEventListener('abort', onAbort, { once: true })
    }

    // Direct upload to Cloudinary MUST NOT include FESHIA Authorization header
    xhr.open('POST', uploadUrl)

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        const percent = Math.min(
          100,
          Math.max(0, Math.round((event.loaded / event.total) * 100)),
        )
        options?.onProgress?.(percent)
      }
    }

    xhr.onload = () => {
      if (settled) return
      settled = true
      cleanup()

      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const parsed = JSON.parse(xhr.responseText) as UploadedMediaResult
          const secureUrl = parsed.secure_url || parsed.url
          if (!secureUrl) {
            reject(
              new ApiError(
                'Upload succeeded but no file URL was returned.',
                xhr.status,
                parsed,
              ),
            )
            return
          }
          options?.onProgress?.(100)
          resolve({
            ...parsed,
            secure_url: secureUrl,
            url: parsed.url || secureUrl,
          })
        } catch {
          reject(
            new ApiError(
              'Invalid response from media upload server.',
              xhr.status,
              xhr.responseText,
            ),
          )
        }
        return
      }

      const message = extractCloudinaryErrorMessage(xhr.responseText, xhr.status)
      reject(new ApiError(message, xhr.status, xhr.responseText))
    }

    xhr.onerror = () => {
      if (settled) return
      settled = true
      cleanup()
      reject(
        new ApiError(
          'Network error during file upload. Please try again.',
          undefined,
          undefined,
          true,
        ),
      )
    }

    xhr.onabort = () => {
      if (settled) return
      settled = true
      cleanup()
      reject(new ApiError('Upload cancelled.', undefined, undefined, true))
    }

    xhr.send(formData)
  })
}

export async function uploadMediaFile(
  file: UploadFileInput,
  options: UploadMediaOptions = {},
): Promise<UploadedMediaResult> {
  if (options.signal?.aborted) {
    throw new ApiError('Upload cancelled.', undefined, undefined, true)
  }

  if (USE_MOCK_DB) {
    options.onProgress?.(25)
    await delay(140)
    if (options.signal?.aborted) {
      throw new ApiError('Upload cancelled.', undefined, undefined, true)
    }
    options.onProgress?.(75)
    await delay(140)
    options.onProgress?.(100)
    const fileName = getUploadFileName(file)
    const folder = options.folder ?? 'general'
    const resourceType = options.resourceType ?? 'auto'
    const mockUrl = `https://res.cloudinary.com/feshia-mock/${resourceType}/upload/${folder}/${encodeURIComponent(fileName)}`
    return {
      secure_url: mockUrl,
      url: mockUrl,
      public_id: `${folder}/${Date.now()}-${fileName}`,
      resource_type: resourceType,
      bytes: getUploadFileSize(file) ?? 1024,
      original_filename: fileName,
    }
  }

  const signature = await requestUploadSignature(
    {
      folder: options.folder,
      resourceType: options.resourceType,
    },
    options.signal,
  )

  const formData = buildCloudinaryFormData(signature, file)
  return postFormToCloudinary(signature.uploadUrl, formData, {
    onProgress: options.onProgress,
    signal: options.signal,
  })
}

function computeMeanProgress(states: UploadFileProgressState[]): number {
  if (states.length === 0) return 0
  const total = states.reduce((acc, item) => acc + item.progress, 0)
  return Math.round(total / states.length)
}

export async function uploadMediaFilesSettled(
  files: UploadFileInput[],
  options: UploadMediaBatchOptions = {},
): Promise<PromiseSettledResult<UploadedMediaResult>[]> {
  const states: UploadFileProgressState[] = files.map((file, index) => ({
    id: `upload-${index}-${Date.now()}`,
    fileName: getUploadFileName(file, index),
    status: 'pending',
    progress: 0,
  }))

  const emit = () => {
    options.onStateChange?.(
      states.map((s) => ({ ...s })),
      computeMeanProgress(states),
    )
  }

  emit()

  return Promise.allSettled(
    files.map(async (file, index) => {
      states[index].status = 'uploading'
      emit()

      try {
        const result = await uploadMediaFile(file, {
          folder: options.folder,
          resourceType: options.resourceType,
          signal: options.signal,
          onProgress: (progress) => {
            states[index].progress = progress
            emit()
          },
        })
        states[index].status = 'success'
        states[index].progress = 100
        states[index].result = result
        emit()
        return result
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'File upload failed.'
        states[index].status = 'error'
        states[index].error = message
        emit()
        throw err
      }
    }),
  )
}

export async function uploadMediaFiles(
  files: UploadFileInput[],
  options: UploadMediaBatchOptions = {},
): Promise<UploadedMediaResult[]> {
  if (files.length === 0) return []

  const settled = await uploadMediaFilesSettled(files, options)
  const firstRejected = settled.find(
    (entry): entry is PromiseRejectedResult => entry.status === 'rejected',
  )
  if (firstRejected) {
    throw firstRejected.reason
  }

  return settled.map(
    (entry) => (entry as PromiseFulfilledResult<UploadedMediaResult>).value,
  )
}

export function toActivityAttachment(
  result: UploadedMediaResult,
  file: UploadFileInput,
): ActivityAttachment {
  return {
    url: result.secure_url || result.url,
    name: getUploadFileName(file),
    mimeType: getUploadFileType(file),
    size: result.bytes ?? getUploadFileSize(file),
  }
}

export function useUploadMedia() {
  const [fileStates, setFileStates] = useState<UploadFileProgressState[]>([])
  const [aggregateProgress, setAggregateProgress] = useState(0)

  const reset = useCallback(() => {
    setFileStates([])
    setAggregateProgress(0)
  }, [])

  const mutation = useMutation({
    mutationFn: async ({
      files,
      folder,
      resourceType,
      signal,
    }: {
      files: UploadFileInput[]
      folder?: UploadFolder
      resourceType?: UploadResourceType
      signal?: AbortSignal
    }) => {
      return uploadMediaFiles(files, {
        folder,
        resourceType,
        signal,
        onStateChange: (states, progress) => {
          setFileStates(states)
          setAggregateProgress(progress)
        },
      })
    },
  })

  return {
    ...mutation,
    fileStates,
    aggregateProgress,
    resetUploadState: reset,
  }
}

export function useUploadMediaFile() {
  return useMutation({
    mutationFn: ({
      file,
      folder,
      resourceType,
      onProgress,
      signal,
    }: {
      file: UploadFileInput
      folder?: UploadFolder
      resourceType?: UploadResourceType
      onProgress?: (progress: number) => void
      signal?: AbortSignal
    }) =>
      uploadMediaFile(file, {
        folder,
        resourceType,
        onProgress,
        signal,
      }),
  })
}
