import axios from 'axios';
import { authHeaders, signInAgain } from './request';

const FetchData = async (endpoint, method, body, callback) => {
  const headers = authHeaders();
  try {
    let response = null
    endpoint = process.env.REACT_APP_API_URL + '/'+endpoint
    switch (method) {
      case 'get':
        response = await axios.get(endpoint, {
          headers: { ...headers, 'Cache-Control': 'no-cache', Pragma: 'no-cache' },
          params: { _t: Date.now() }
        });
        callback(response.data)
        break;
      case 'delete':
        response = await axios.delete(endpoint, { data: body, headers })
        callback(response?.data?.message)
        break;
      case 'put':
        response = await axios.put(endpoint, body, { headers })
        callback(response)
        break;
      case 'post':
        response = await axios.post(endpoint, body, { headers })
        if (endpoint.indexOf('login') === -1 || endpoint.indexOf('search') === -1) {
          callback(response)
        } break;
      default:
        break;
    }

  } catch (error) {
    if (error.response?.status === 401) { signInAgain(); return; }
    // The pages look for the server's answer in "data", also when it refused something
    if (error.response?.data) error.data = error.response.data
    callback(method === 'delete' && error.data?.message ? error.data.message : error)

    console.error(error)
  }
};

export default FetchData
