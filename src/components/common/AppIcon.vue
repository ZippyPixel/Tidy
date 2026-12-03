<template>
  <component :is="icon" :size="Number(size)" :stroke-width="Number(strokeWidth)" />
</template>

<script>
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  Clock,
  CloudRain,
  Droplet,
  EllipsisVertical,
  Globe,
  Info,
  Languages,
  LocateFixed,
  Lock,
  MapPin,
  MapPinOff,
  Moon,
  RotateCcw,
  Search,
  Settings,
  SlidersHorizontal,
  Sun,
  Sunrise,
  Sunset,
  X
} from 'lucide-vue-next'

// Icons used in the app, keyed by their lucide name (kebab-case).
// Add new icons here so only the ones we use end up in the bundle.
const icons = {
  'arrow-down': ArrowDown,
  'arrow-left': ArrowLeft,
  'arrow-up': ArrowUp,
  calendar: Calendar,
  check: Check,
  'chevron-left': ChevronLeft,
  'chevron-right': ChevronRight,
  'chevrons-up-down': ChevronsUpDown,
  clock: Clock,
  'cloud-rain': CloudRain,
  droplet: Droplet,
  'ellipsis-vertical': EllipsisVertical,
  globe: Globe,
  info: Info,
  languages: Languages,
  'locate-fixed': LocateFixed,
  lock: Lock,
  'location-off': MapPinOff,
  'map-pin': MapPin,
  moon: Moon,
  'rotate-ccw': RotateCcw,
  search: Search,
  settings: Settings,
  'sliders-horizontal': SlidersHorizontal,
  sun: Sun,
  sunrise: Sunrise,
  sunset: Sunset,
  x: X
}

export default {
  name: 'AppIcon',
  props: {
    /** Icon name from https://lucide.dev/icons — must be registered in the icons map above */
    name: {
      type: String,
      required: true,
      validator: (v) => v in icons
    },
    /** Icon size in pixels */
    size: {
      type: [Number, String],
      default: 24
    },
    /** SVG stroke width */
    strokeWidth: {
      type: [Number, String],
      default: 2
    }
  },
  computed: {
    icon() {
      return icons[this.name]
    }
  }
}
</script>
