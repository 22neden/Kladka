import React from 'react';
import { FavoritesScreen } from '../../screens/FavoritesScreen';
import { navigate } from '../../lib/navigation';
export default function FavoritesRoute() { return <FavoritesScreen navigate={navigate} />; }
