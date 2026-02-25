package com.swimnorms

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Brightness4
import androidx.compose.material.icons.filled.Brightness7
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.GridView
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.TableRows
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            SwimNormsApp()
        }
    }
}

enum class DisplayMode(val title: String) {
    TABLE("Таблица"),
    BADGES("Значки")
}

enum class ThemeMode(val title: String) {
    LIGHT("Светлая"),
    DARK("Тёмная"),
    SYSTEM("Системная")
}

data class SwimFilters(
    val pool: PoolLength,
    val gender: Gender,
    val stroke: Stroke,
    val distance: Int
)

@Composable
fun SwimNormsApp() {
    var themeMode by rememberSaveable { mutableStateOf(ThemeMode.SYSTEM) }
    var displayMode by rememberSaveable { mutableStateOf(DisplayMode.TABLE) }
    val useDark = when (themeMode) {
        ThemeMode.LIGHT -> false
        ThemeMode.DARK -> true
        ThemeMode.SYSTEM -> androidx.compose.foundation.isSystemInDarkTheme()
    }

    SwimTheme(darkTheme = useDark) {
        SwimHomeScreen(
            themeMode = themeMode,
            displayMode = displayMode,
            onThemeChange = { themeMode = it },
            onDisplayModeChange = { displayMode = it }
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun SwimHomeScreen(
    themeMode: ThemeMode,
    displayMode: DisplayMode,
    onThemeChange: (ThemeMode) -> Unit,
    onDisplayModeChange: (DisplayMode) -> Unit
) {
    var filters by rememberSaveable {
        mutableStateOf(
            SwimFilters(
                pool = PoolLength.METERS_50,
                gender = Gender.MALE,
                stroke = Stroke.FREESTYLE,
                distance = 50
            )
        )
    }
    var selectedNorm by remember { mutableStateOf<NormEntry?>(null) }
    var showSettings by rememberSaveable { mutableStateOf(false) }

    val availableDistances = distanceOptions(filters.pool, filters.stroke)
    if (filters.distance !in availableDistances) {
        filters = filters.copy(distance = availableDistances.first())
    }

    val norms = remember(filters) {
        NormRepository.normsFor(filters.pool, filters.gender, filters.stroke, filters.distance)
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    Column {
                        Text("Плавание (Россия)")
                        Text("Нормативы бассейн 25/50 м", style = MaterialTheme.typography.labelMedium)
                    }
                },
                actions = {
                    IconButton(onClick = { showSettings = true }) {
                        Icon(Icons.Default.Settings, contentDescription = "Настройки")
                    }
                    IconButton(onClick = {
                        onThemeChange(
                            when (themeMode) {
                                ThemeMode.DARK -> ThemeMode.LIGHT
                                ThemeMode.LIGHT -> ThemeMode.DARK
                                ThemeMode.SYSTEM -> ThemeMode.LIGHT
                            }
                        )
                    }) {
                        Icon(
                            if (themeMode == ThemeMode.DARK) Icons.Default.Brightness7 else Icons.Default.Brightness4,
                            contentDescription = "Сменить тему"
                        )
                    }
                }
            )
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(12.dp)
        ) {
            FilterPanel(
                filters = filters,
                onFiltersChange = { filters = it },
                displayMode = displayMode,
                onDisplayModeChange = onDisplayModeChange
            )
            Spacer(Modifier.height(12.dp))
            if (displayMode == DisplayMode.TABLE) {
                NormsTable(norms = norms, onClick = { selectedNorm = it })
            } else {
                NormsBadges(norms = norms, onClick = { selectedNorm = it })
            }
        }
    }

    selectedNorm?.let {
        NormDetailDialog(
            entry = it,
            pool = filters.pool,
            stroke = filters.stroke,
            gender = filters.gender,
            distance = filters.distance,
            onDismiss = { selectedNorm = null }
        )
    }

    if (showSettings) {
        SettingsDialog(
            themeMode = themeMode,
            displayMode = displayMode,
            onThemeChange = onThemeChange,
            onDisplayModeChange = onDisplayModeChange,
            onDismiss = { showSettings = false }
        )
    }
}

@Composable
private fun FilterPanel(
    filters: SwimFilters,
    onFiltersChange: (SwimFilters) -> Unit,
    displayMode: DisplayMode,
    onDisplayModeChange: (DisplayMode) -> Unit
) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
            ChoiceChip(
                label = "Бассейн",
                value = filters.pool.title,
                options = PoolLength.entries.map { it.title },
                onSelected = { title ->
                    val pool = PoolLength.entries.first { it.title == title }
                    val stroke = filters.stroke
                    val distance = distanceOptions(pool, stroke).first()
                    onFiltersChange(filters.copy(pool = pool, distance = distance))
                },
                modifier = Modifier.weight(1f)
            )
            ChoiceChip(
                label = "Пол",
                value = filters.gender.title,
                options = Gender.entries.map { it.title },
                onSelected = { title ->
                    onFiltersChange(filters.copy(gender = Gender.entries.first { it.title == title }))
                },
                modifier = Modifier.weight(1f)
            )
        }

        ChoiceChip(
            label = "Стиль",
            value = filters.stroke.title,
            options = Stroke.entries.map { it.title },
            onSelected = { title ->
                val stroke = Stroke.entries.first { it.title == title }
                val distance = distanceOptions(filters.pool, stroke).first()
                onFiltersChange(filters.copy(stroke = stroke, distance = distance))
            },
            modifier = Modifier.fillMaxWidth()
        )

        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
            ChoiceChip(
                label = "Дистанция",
                value = "${filters.distance} м",
                options = distanceOptions(filters.pool, filters.stroke).map { "$it м" },
                onSelected = { title ->
                    onFiltersChange(filters.copy(distance = title.removeSuffix(" м").toInt()))
                },
                modifier = Modifier.weight(1f)
            )

            SingleChoiceSegmentedButtonRow(modifier = Modifier.weight(1f)) {
                DisplayMode.entries.forEachIndexed { index, mode ->
                    SegmentedButton(
                        selected = displayMode == mode,
                        onClick = { onDisplayModeChange(mode) },
                        shape = androidx.compose.material3.SegmentedButtonDefaults.itemShape(
                            index = index,
                            count = DisplayMode.entries.size
                        ),
                        icon = {
                            Icon(
                                if (mode == DisplayMode.TABLE) Icons.Default.TableRows else Icons.Default.GridView,
                                null
                            )
                        }
                    ) {
                        Text(mode.title)
                    }
                }
            }
        }
    }
}

@Composable
private fun ChoiceChip(
    label: String,
    value: String,
    options: List<String>,
    onSelected: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    var expanded by remember { mutableStateOf(false) }
    Surface(
        modifier = modifier.clickable { expanded = true },
        shape = RoundedCornerShape(12.dp),
        tonalElevation = 2.dp
    ) {
        Column(Modifier.padding(10.dp)) {
            Text(label, style = MaterialTheme.typography.labelSmall)
            Text(value, style = MaterialTheme.typography.bodyLarge, fontWeight = FontWeight.Medium)
        }
        DropdownMenu(expanded = expanded, onDismissRequest = { expanded = false }) {
            options.forEach {
                DropdownMenuItem(
                    text = { Text(it) },
                    onClick = {
                        onSelected(it)
                        expanded = false
                    }
                )
            }
        }
    }
}

@Composable
private fun NormsTable(norms: List<NormEntry>, onClick: (NormEntry) -> Unit) {
    LazyColumn(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        items(norms) { norm ->
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable { onClick(norm) }
                    .background(MaterialTheme.colorScheme.surfaceVariant, RoundedCornerShape(10.dp))
                    .padding(10.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    "${norm.rank.icon} ${norm.rank.shortTitle}",
                    modifier = Modifier.weight(1f),
                    fontWeight = FontWeight.SemiBold
                )
                Text(formatSeconds(norm.seconds), fontWeight = FontWeight.Medium)
            }
        }
    }
}

@Composable
private fun NormsBadges(norms: List<NormEntry>, onClick: (NormEntry) -> Unit) {
    LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        items(norms.chunked(2)) { row ->
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                row.forEach { norm ->
                    Card(
                        modifier = Modifier
                            .weight(1f)
                            .clickable { onClick(norm) },
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant)
                    ) {
                        Column(
                            Modifier
                                .fillMaxWidth()
                                .padding(12.dp),
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            Text(norm.rank.icon, style = MaterialTheme.typography.headlineMedium)
                            Spacer(Modifier.height(6.dp))
                            Text(norm.rank.shortTitle, fontWeight = FontWeight.Bold)
                            Text(formatSeconds(norm.seconds), style = MaterialTheme.typography.titleMedium)
                        }
                    }
                }
                if (row.size == 1) {
                    Spacer(Modifier.weight(1f))
                }
            }
        }
    }
}

@Composable
private fun NormDetailDialog(
    entry: NormEntry,
    pool: PoolLength,
    stroke: Stroke,
    gender: Gender,
    distance: Int,
    onDismiss: () -> Unit
) {
    val splits = splitByChunk(entry.seconds, distance)
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Детальная информация") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                DetailLine("Разряд", "${entry.rank.icon} ${entry.rank.fullTitle}")
                DetailLine("Норматив", formatSeconds(entry.seconds))
                DetailLine("Пол", gender.title)
                DetailLine("Стиль", stroke.title)
                DetailLine("Бассейн", pool.title)
                DetailLine("Дистанция", "$distance м")
                Text("Раскладка", fontWeight = FontWeight.Bold)
                splits.forEach { (chunk, value) ->
                    DetailLine("$chunk м", formatSeconds(value))
                }
            }
        },
        confirmButton = {
            TextButton(onClick = onDismiss) {
                Icon(Icons.Default.Close, contentDescription = null)
                Text("Закрыть")
            }
        }
    )
}

@Composable
private fun DetailLine(label: String, value: String) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(label, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(value, fontWeight = FontWeight.Medium)
    }
}

@Composable
private fun SettingsDialog(
    themeMode: ThemeMode,
    displayMode: DisplayMode,
    onThemeChange: (ThemeMode) -> Unit,
    onDisplayModeChange: (DisplayMode) -> Unit,
    onDismiss: () -> Unit
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Настройки") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text("Тема")
                ThemeMode.entries.forEach {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        RadioButton(selected = it == themeMode, onClick = { onThemeChange(it) })
                        Text(it.title)
                    }
                }
                Text("Отображение")
                DisplayMode.entries.forEach {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        RadioButton(selected = it == displayMode, onClick = { onDisplayModeChange(it) })
                        Text(it.title)
                    }
                }
            }
        },
        confirmButton = {
            TextButton(onClick = onDismiss) {
                Text("Готово")
            }
        }
    )
}

private fun splitByChunk(totalSeconds: Double, distance: Int): List<Pair<Int, Double>> {
    val chunks = listOf(25, 50, 100, 200).filter { it <= distance }
    return chunks.map { chunk ->
        chunk to (totalSeconds / distance * chunk)
    }
}

private fun formatSeconds(seconds: Double): String {
    val minutes = (seconds / 60).toInt()
    val remain = seconds - (minutes * 60)
    return if (minutes > 0) "%d:%05.2f".format(minutes, remain) else "%.2f".format(seconds)
}
