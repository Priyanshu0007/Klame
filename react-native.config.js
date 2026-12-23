module.exports = {
  dependencies: {
    // Only Android's search bar uses it. On iOS the system moves its own search bar.
    'react-native-keyboard-controller': { platforms: { ios: null } },
  },
};
