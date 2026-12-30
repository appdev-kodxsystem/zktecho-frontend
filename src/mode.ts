/**
 * The app runs on its own with sample data. To use the backend, set VITE_USE_BACKEND=true in .env
 * (see .env.example) and start the API from the `backend` branch.
 */
export const useBackend = import.meta.env.VITE_USE_BACKEND === 'true'
