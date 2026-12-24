import React from 'react';
import { HomeScreen } from '../../screens/HomeScreen';
import { navigate } from '../../lib/navigation';
export default function HomeRoute() { return <HomeScreen navigate={navigate} />; }
