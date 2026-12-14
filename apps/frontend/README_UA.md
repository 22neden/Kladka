# Сайт, Android та iOS Kladka.UA
Основна інструкція — [../../README_UA.md](../../README_UA.md). Почніть із кореня KLADKA: npm.cmd run setup, далі npm.cmd run demo.
У цій папці працюють Expo SDK 58 і React Native. Сервер знаходиться в ../backend. База — MongoDB через Express.
src/domain — правила пошуку, спільні із сервером. Після змін у ній виконайте npm.cmd run build:domain.
Не запускайте expo у backend і не копіюйте MONGODB_URI в EXPO_PUBLIC_*.
