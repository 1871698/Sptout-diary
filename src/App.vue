<script lang="ts">
export default {}
</script>

<style lang="scss">
@use './styles/theme';
@use './styles/tokens' as t;

.sheet { display: flex; flex-direction: column; gap: 24rpx; }
.panel {
  padding: t.$space-4;
  border: 1px solid var(--sprout-border);
  border-radius: t.$feature-radius;
  background: var(--sprout-surface);
  box-shadow: var(--sprout-card-shadow);
}
.field { display: flex; flex-direction: column; gap: 8rpx; }
.field input, .field textarea, .field picker {
  box-sizing: border-box; min-height: 44px; width: 100%; padding: 16rpx;
  border: 1px solid var(--sprout-border); border-radius: t.$field-radius;
  background: var(--sprout-surface); color: var(--sprout-text);
}
.muted { color: var(--sprout-secondary); font-size: 14px; }
.row { display: flex; align-items: center; flex-wrap: wrap; gap: 16rpx; }
</style>
