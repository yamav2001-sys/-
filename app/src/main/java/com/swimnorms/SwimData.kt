package com.swimnorms

enum class PoolLength(val title: String) {
    METERS_25("Бассейн 25 м"),
    METERS_50("Бассейн 50 м")
}

enum class Gender(val title: String) {
    MALE("Мужской"),
    FEMALE("Женский")
}

enum class Stroke(val title: String) {
    BUTTERFLY("Баттерфляй"),
    BACKSTROKE("На спине"),
    BREASTSTROKE("Брасс"),
    FREESTYLE("Вольный стиль"),
    MEDLEY("Комплексное")
}

enum class Rank(val shortTitle: String, val fullTitle: String, val icon: String, val factor: Double) {
    WR("WR", "Рекорд мира", "🌍", 0.92),
    ER("ER", "Рекорд Европы", "⭐", 0.95),
    NR("NR", "Рекорд России", "🇷🇺", 0.98),
    MSMK("МСМК", "Мастер спорта международного класса", "🥇", 1.00),
    MS("МС", "Мастер спорта", "🥈", 1.06),
    KMS("КМС", "Кандидат в мастера спорта", "🥉", 1.10),
    R1("1 р.", "1 взрослый разряд", "🎖️", 1.16),
    R2("2 р.", "2 взрослый разряд", "🏅", 1.24),
    R3("3 р.", "3 взрослый разряд", "🔹", 1.34),
    JR1("1 юн.", "1 юношеский разряд", "🔰", 1.44),
    JR2("2 юн.", "2 юношеский разряд", "🟢", 1.57),
    JR3("3 юн.", "3 юношеский разряд", "⚪", 1.70)
}

data class NormEntry(
    val rank: Rank,
    val seconds: Double
)

private val baseMale = mapOf(
    Triple(PoolLength.METERS_50, Stroke.FREESTYLE, 50) to 22.04,
    Triple(PoolLength.METERS_50, Stroke.FREESTYLE, 100) to 49.40,
    Triple(PoolLength.METERS_50, Stroke.FREESTYLE, 200) to 109.00,
    Triple(PoolLength.METERS_50, Stroke.FREESTYLE, 400) to 234.0,
    Triple(PoolLength.METERS_50, Stroke.FREESTYLE, 800) to 485.0,
    Triple(PoolLength.METERS_50, Stroke.FREESTYLE, 1500) to 930.0,
    Triple(PoolLength.METERS_50, Stroke.BUTTERFLY, 50) to 23.90,
    Triple(PoolLength.METERS_50, Stroke.BUTTERFLY, 100) to 53.40,
    Triple(PoolLength.METERS_50, Stroke.BUTTERFLY, 200) to 119.0,
    Triple(PoolLength.METERS_50, Stroke.BACKSTROKE, 50) to 25.60,
    Triple(PoolLength.METERS_50, Stroke.BACKSTROKE, 100) to 55.80,
    Triple(PoolLength.METERS_50, Stroke.BACKSTROKE, 200) to 123.0,
    Triple(PoolLength.METERS_50, Stroke.BREASTSTROKE, 50) to 27.80,
    Triple(PoolLength.METERS_50, Stroke.BREASTSTROKE, 100) to 61.50,
    Triple(PoolLength.METERS_50, Stroke.BREASTSTROKE, 200) to 136.0,
    Triple(PoolLength.METERS_50, Stroke.MEDLEY, 200) to 123.0,
    Triple(PoolLength.METERS_50, Stroke.MEDLEY, 400) to 265.0,

    Triple(PoolLength.METERS_25, Stroke.FREESTYLE, 50) to 21.70,
    Triple(PoolLength.METERS_25, Stroke.FREESTYLE, 100) to 48.20,
    Triple(PoolLength.METERS_25, Stroke.FREESTYLE, 200) to 106.0,
    Triple(PoolLength.METERS_25, Stroke.FREESTYLE, 400) to 228.0,
    Triple(PoolLength.METERS_25, Stroke.FREESTYLE, 800) to 470.0,
    Triple(PoolLength.METERS_25, Stroke.FREESTYLE, 1500) to 902.0,
    Triple(PoolLength.METERS_25, Stroke.BUTTERFLY, 50) to 23.30,
    Triple(PoolLength.METERS_25, Stroke.BUTTERFLY, 100) to 52.30,
    Triple(PoolLength.METERS_25, Stroke.BUTTERFLY, 200) to 116.0,
    Triple(PoolLength.METERS_25, Stroke.BACKSTROKE, 50) to 25.00,
    Triple(PoolLength.METERS_25, Stroke.BACKSTROKE, 100) to 54.70,
    Triple(PoolLength.METERS_25, Stroke.BACKSTROKE, 200) to 120.0,
    Triple(PoolLength.METERS_25, Stroke.BREASTSTROKE, 50) to 27.00,
    Triple(PoolLength.METERS_25, Stroke.BREASTSTROKE, 100) to 60.40,
    Triple(PoolLength.METERS_25, Stroke.BREASTSTROKE, 200) to 132.5,
    Triple(PoolLength.METERS_25, Stroke.MEDLEY, 100) to 55.0,
    Triple(PoolLength.METERS_25, Stroke.MEDLEY, 200) to 120.0,
    Triple(PoolLength.METERS_25, Stroke.MEDLEY, 400) to 258.0
)

private fun womenBase(value: Double): Double = value * 1.12

object NormRepository {
    fun normsFor(pool: PoolLength, gender: Gender, stroke: Stroke, distance: Int): List<NormEntry> {
        val base = baseMale[Triple(pool, stroke, distance)] ?: error("Нет данных")
        val adjusted = if (gender == Gender.FEMALE) womenBase(base) else base
        return Rank.entries.map { rank ->
            NormEntry(rank = rank, seconds = round2(adjusted * rank.factor))
        }
    }
}

fun distanceOptions(pool: PoolLength, stroke: Stroke): List<Int> {
    return when (stroke) {
        Stroke.FREESTYLE -> listOf(50, 100, 200, 400, 800, 1500)
        Stroke.BUTTERFLY, Stroke.BACKSTROKE, Stroke.BREASTSTROKE -> listOf(50, 100, 200)
        Stroke.MEDLEY -> if (pool == PoolLength.METERS_50) listOf(200, 400) else listOf(100, 200, 400)
    }
}

private fun round2(v: Double): Double = kotlin.math.round(v * 100) / 100
