export const MAX_CLOTHING_PHOTO_DATA_URL_LENGTH = 600_000

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024
const MAX_IMAGE_DIMENSION = 1200
const MAX_IMAGE_PIXELS = 40_000_000

export async function prepareClothingPhoto(
  file,
  { maxDataUrlLength = MAX_CLOTHING_PHOTO_DATA_URL_LENGTH } = {},
) {
  const supportedImageTypes = [
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'image/avif',
    'image/heic',
    'image/heif',
  ]
  if (!file || !supportedImageTypes.includes(file.type) || file.size <= 0) {
    throw new Error('Choose a valid image file for the clothing photo.')
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Choose an image that is 10 MB or smaller.')
  }

  const imageUrl = URL.createObjectURL(file)

  try {
    const image = await new Promise((resolve, reject) => {
      const loadedImage = new Image()
      loadedImage.onload = () => resolve(loadedImage)
      loadedImage.onerror = () => reject(new Error('The selected image could not be opened.'))
      loadedImage.src = imageUrl
    })

    if (image.naturalWidth * image.naturalHeight > MAX_IMAGE_PIXELS) {
      throw new Error('Choose an image with lower resolution.')
    }

    const scale = Math.min(
      1,
      MAX_IMAGE_DIMENSION / Math.max(image.naturalWidth, image.naturalHeight),
    )
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))

    const context = canvas.getContext('2d')
    if (!context) {
      throw new Error('This browser could not prepare the clothing photo.')
    }

    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)

    for (const quality of [0.78, 0.66, 0.54]) {
      const photoDataUrl = canvas.toDataURL('image/jpeg', quality)
      if (photoDataUrl.length <= maxDataUrlLength) {
        return photoDataUrl
      }
    }

    throw new Error('Photo is too large after resizing. Choose a smaller image.')
  } catch (error) {
    if (error instanceof Error) {
      throw error
    }
    throw new Error('This browser could not prepare the clothing photo.')
  } finally {
    URL.revokeObjectURL(imageUrl)
  }
}
