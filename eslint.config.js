import securityRules from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**/*', 'node_modules/**/*'],
  },
  ...(Array.isArray(securityRules.configs['flat/recommended'])
    ? securityRules.configs['flat/recommended']
    : [securityRules.configs['flat/recommended']]),
];
