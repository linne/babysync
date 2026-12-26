const API_BASE = '/api';

async function request(url, options = {}) {
  const response = await fetch(`${API_BASE}${url}`, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  if (!response.ok) {
    if(response.status===401 && !url.startsWith('/auth/')) window.location.replace('/login');
    const detail=await response.json().catch(()=>({}));
    throw new Error(detail.message || response.statusText || 'Request failed');
  }

  return response.json();
}

export const api = {
  auth: {
    me: () => request('/auth/user'),
    updateMe: (data) => request('/auth/user', { method: 'PUT', body: JSON.stringify(data) }),
    logout: async () => {
      await request('/auth/logout',{method:'POST'});
      for (const key of Object.keys(localStorage)) {
        if (key === 'tend_active_timer' || key.startsWith('tend_active_timer:')) localStorage.removeItem(key);
      }
      window.location.replace('/');
    },
    redirectToLogin: () => { window.location.href = '/login'; },
  },
  
  households: {
    leave: id=>request('/households/'+id+'/leave',{method:'POST'}),
    select: id=>request('/households/'+id+'/select',{method:'POST'}),
    list: () => request('/households'),
    create: (data) => request('/households', { method: 'POST', body: JSON.stringify(data) }),
    update: (id, data) => request(`/households/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  },
  
  tasks: {
    list: (sort, limit) => {
      const params = new URLSearchParams();
      if (sort) params.set('sort', sort);
      if (limit) params.set('limit', limit.toString());
      return request(`/tasks?${params}`);
    },
    filter: (filters) => {
      const params = new URLSearchParams(filters);
      return request(`/tasks?${params}`);
    },
    create: (data) => request('/tasks', { method: 'POST', body: JSON.stringify(data) }),
    batch: (action, data) => request('/tasks/batch-'+action,{method:action === 'update'?'PUT':'POST',body:JSON.stringify(data)}),
    applyTemplate: (tasks) => request('/tasks/apply-template',{method:'POST',body:JSON.stringify(tasks)}),
    bulkCreate: (tasks) => request('/tasks/bulk', { method: 'POST', body: JSON.stringify(tasks) }),
    update: (id, data) => request(`/tasks/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id) => request(`/tasks/${id}`, { method: 'DELETE' }),
  },
  
  templates: {
    list: () => request('/templates'),
    filter: (filters) => {
      const params = new URLSearchParams();
      if (filters.household_id) params.set('household_id',filters.household_id);
      if (filters.is_system !== undefined) params.set('is_system', filters.is_system.toString());
      return request(`/templates?${params}`);
    },
    create: (data) => request('/templates', { method: 'POST', body: JSON.stringify(data) }),
  },
  
  householdMembers: {
    list: id => request('/household-members?household_id='+encodeURIComponent(id)),
    create: (data) => request('/household-members', { method: 'POST', body: JSON.stringify(data) }),
    update: (id, data) => request(`/household-members/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id) => request(`/household-members/${id}`, { method: 'DELETE' }),
  },
  
  calendar: {
    getToken: householdId => request('/calendar/token', { method: 'POST', body: JSON.stringify({ householdId }) }),
    regenerateToken: householdId => request('/calendar/token', { method: 'POST', body: JSON.stringify({ regenerate: true, householdId }) }),
  },

  notifications: {
    list: () => request('/notifications'),
    unreadCount: () => request('/notifications/unread-count'),
    markRead: (id) => request(`/notifications/${id}/read`, { method: 'PUT' }),
    markAllRead: () => request('/notifications/read-all', { method: 'PUT' }),
  },
};

export const base44 = {
  entities: {
    Household: {
      list: async () => {
        const result = await api.households.list();
        return result.map(convertFromCamelCase);
      },
      create: async (data) => {
        const result = await api.households.create(convertToSnakeCase(data));
        return convertFromCamelCase(result);
      },
      update: async (id, data) => {
        const result = await api.households.update(id, convertToSnakeCase(data));
        return convertFromCamelCase(result);
      },
    },
    Task: {
      list: async (sort = null, limit = null) => {
        const result = await api.tasks.list(sort, limit);
        return result.map(convertFromCamelCase);
      },
      filter: async (filters) => {
        const result = await api.tasks.filter(convertToSnakeCase(filters));
        return result.map(convertFromCamelCase);
      },
      create: async (data) => {
        const result = await api.tasks.create(convertToSnakeCase(data));
        return convertFromCamelCase(result);
      },
      bulkCreate: async (tasks) => {
        const result = await api.tasks.bulkCreate(tasks.map(convertToSnakeCase));
        return result.map(convertFromCamelCase);
      },
      update: async (id, data) => {
        const result = await api.tasks.update(id, convertToSnakeCase(data));
        return convertFromCamelCase(result);
      },
      delete: api.tasks.delete,
    },
    Template: {
      list: api.templates.list,
      filter: (filters) => api.templates.filter(convertToSnakeCase(filters)),
      create: (data) => api.templates.create(convertToSnakeCase(data)),
    },
    HouseholdMember: {
      list: async id => {
        const result = await api.householdMembers.list(id);
        return result.map(convertFromCamelCase);
      },
      create: async (data) => {
        const result = await api.householdMembers.create(convertToSnakeCase(data));
        return convertFromCamelCase(result);
      },
      update: async (id, data) => {
        const result = await api.householdMembers.update(id, convertToSnakeCase(data));
        return convertFromCamelCase(result);
      },
      delete: api.householdMembers.delete,
    },
  },
  auth: {
    me: async () => {
      const user = await api.auth.me();
      return {
        id: user.id,
        email: user.email,
        full_name: [user.firstName, user.lastName].filter(Boolean).join(' ') || user.email,
        profile_picture_url: user.profileImageUrl,
        receives_notifications: user.receivesNotifications,
      };
    },
    updateMe: (data) => api.auth.updateMe(convertToSnakeCase(data)),
    logout: api.auth.logout,
    redirectToLogin: api.auth.redirectToLogin,
  },
};

function convertToSnakeCase(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(convertToSnakeCase);
  
  const converted = {};
  for (const [key, value] of Object.entries(obj)) {
    const snakeKey = key === 'use24hFormat' ? 'use_24h_format' : key.replace(/([A-Z])/g, '_$1').toLowerCase();
    converted[snakeKey] = value;
  }
  return converted;
}

function convertFromCamelCase(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(convertFromCamelCase);
  
  const converted = {};
  for (const [key, value] of Object.entries(obj)) {
    const snakeKey = key === 'use24hFormat' ? 'use_24h_format' : key.replace(/([A-Z])/g, '_$1').toLowerCase();
    converted[snakeKey] = typeof value === 'object' && value !== null ? convertFromCamelCase(value) : value;
  }
  return converted;
}
