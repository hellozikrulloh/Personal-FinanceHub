export default async function handler(request, response) {
  try {
    const backendUrl = 'https://personal-financehub-backend.onrender.com/health';
    const res = await fetch(backendUrl);
    
    if (!res.ok) {
      throw new Error(`Backend responded with status: ${res.status}`);
    }
    
    const data = await res.json();
    
    return response.status(200).json({
      status: 'ok',
      message: 'Pinged backend successfully from Vercel',
      backendData: data
    });
  } catch (error) {
    return response.status(500).json({
      status: 'error',
      message: 'Failed to ping backend',
      error: error.message
    });
  }
}
