// One Axios instance for the whole app. Responses are unwrapped to their data.
import axios from 'axios';

const http = axios.create({ baseURL: '/api/v1', withCredentials: true });

http.interceptors.response.use(
  (response) => response.data.data,
  (error) => {
    const message = error.response?.data?.error?.message || 'Cannot reach the server. Is the API running?';
    // An expired session sends the user back to the sign-in page.
    if (error.response?.status === 401 && !error.config.url.startsWith('/auth/')) window.location.assign('/login');
    return Promise.reject(new Error(message));
  },
);

export default http;
