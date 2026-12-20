import { FlatCompat } from '@eslint/eslintrc'
import nextConfig from 'eslint-config-next/core-web-vitals'

const compat = new FlatCompat({
  baseDirectory: import.meta.dirname,
})

const nextPluginNames = new Set([
  '@typescript-eslint',
  'import',
  'jsx-a11y',
  'react',
  'react-hooks',
])

const rocketseatConfig = compat
  .extends('@rocketseat/eslint-config/next')
  .map((config) => {
    const plugins = Object.fromEntries(
      Object.entries(config.plugins ?? {}).filter(
        ([name]) => !nextPluginNames.has(name),
      ),
    )

    const rules = Object.fromEntries(
      Object.entries(config.rules ?? {}).filter(
        ([name]) => !name.startsWith('@typescript-eslint/'),
      ),
    )

    return {
      ...config,
      plugins,
      rules,
    }
  })

const config = [
  ...rocketseatConfig,
  ...nextConfig,
  {
    ignores: [
      '**/generated/**',
      '**/.next/**',
      '**/out/**',
      '**/build/**',
      '**/dist/**',
      '**/coverage/**',
      '**/.cache/**',
      '**/.turbo/**',
      '**/.pnpm-store/**',
      '**/tmp/**',
      '**/temp/**',
      '**/*.tsbuildinfo',
      '**/*.log',
      '**/*.tmp',
    ],
  },
  {
    rules: {
      '@typescript-eslint/no-namespace': 'off',
      camelcase: [
        'error',
        {
          allow: [
            'allowed_payment_method_types',
            'amount_off',
            'cancel_url',
            'duration_in_months',
            'delivery_city',
            'delivery_complement',
            'delivery_neighborhood',
            'delivery_number',
            'delivery_recipient',
            'delivery_state',
            'delivery_street',
            'delivery_zip_code',
            'line_items',
            'max_redemptions',
            'minimum_amount',
            'minimum_amount_currency',
            'payment_intent_data',
            'payment_method_options',
            'preco_max',
            'preco_min',
            'price_data',
            'product_data',
            'promotion_code',
            'rating_min',
            'redeem_by',
            'shipping_amount',
            'success_url',
            'times_redeemed',
            'unit_amount',
            'unstable_cache',
            'userId_productId',
            'expires_at',
            'first_time_transaction',
            'percent_off',
          ],
        },
      ],
      'no-void': 'off',
      'react-hooks/preserve-manual-memoization': 'off',
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
]

export default config
