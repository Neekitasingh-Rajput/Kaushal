// Loads data for a page and provides loading, error and reload.
import { useCallback, useEffect, useState } from 'react';
import api from '../services/api';

export default function useFetch(url) {
  const [state, setState] = useState({ url: null, data: null, error: '' });

  const reload = useCallback(() => api.get(url).then(
    (data) => setState({ url, data, error: '' }),
    (error) => setState({ url, data: null, error: error.message }),
  ), [url]);

  useEffect(() => { reload(); }, [reload]);

  const current = state.url === url; // ignore data that belongs to a previous page
  return { data: current ? state.data : null, error: current ? state.error : '', loading: !current, reload };
}
