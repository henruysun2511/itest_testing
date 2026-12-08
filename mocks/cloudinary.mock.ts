// Mock Cloudinary Service cho kiểm thử upload media
export const cloudinaryMock = {
  upload: async () => ({ secure_url: 'https://mock.cloudinary.local/file.png', public_id: 'mock_id' }),
};
