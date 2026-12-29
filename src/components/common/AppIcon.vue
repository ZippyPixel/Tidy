<template>
  <component :is="icon" :size="Number(size)" :stroke-width="Number(strokeWidth)" />
</template>

<script>
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  Calendar,
  Check,
  ChevronLeft,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ChevronsUpDown,
  Clock,
  CloudRain,
  Copy,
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
  RotateCw,
  Search,
  Settings,
  Share,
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
  'book-open': BookOpen,
  calendar: Calendar,
  check: Check,
  'chevron-left': ChevronLeft,
  'chevron-right': ChevronRight,
  'chevron-up': ChevronUp,
  'chevron-down': ChevronDown,
  'chevrons-up-down': ChevronsUpDown,
  clock: Clock,
  'cloud-rain': CloudRain,
  copy: Copy,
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
  'rotate-cw': RotateCw,
  search: Search,
  settings: Settings,
  share: Share,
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
