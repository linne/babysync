import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

export default function NavigationTracker() {
    const location = useLocation();

    useEffect(() => {
        // Simple page view tracking - can be extended with analytics later
        console.debug('Page view:', location.pathname);
    }, [location]);

    return null;
}
