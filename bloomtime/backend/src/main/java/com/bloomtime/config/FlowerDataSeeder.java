package com.bloomtime.config;

import com.bloomtime.entity.Flower;
import com.bloomtime.repository.FlowerRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class FlowerDataSeeder implements CommandLineRunner {

    private final FlowerRepository flowerRepository;

    public FlowerDataSeeder(FlowerRepository flowerRepository) {
        this.flowerRepository = flowerRepository;
    }

    @Override
    public void run(String... args) {
        if (flowerRepository.count() > 0) {
            return;
        }

        List<Flower> defaults = List.of(
                new Flower(
                        "rose",
                        "Rose",
                        "Soft blush petals that reward steady, gentle attention and patient deep work.",
                        "svg://rose",
                        "#E89AB2",
                        0
                ),
                new Flower(
                        "sunflower",
                        "Sunflower",
                        "A bright golden bloom that follows your focus across energetic study sprints.",
                        "svg://sunflower",
                        "#E4A93B",
                        0
                ),
                new Flower(
                        "tulip",
                        "Tulip",
                        "Clean spring cup petals suited for morning planning and calm reading sessions.",
                        "svg://tulip",
                        "#DC8A9F",
                        0
                ),
                new Flower(
                        "daisy",
                        "Daisy",
                        "Fresh ivory meadow blossoms for quick momentum and light creative tasks.",
                        "svg://daisy",
                        "#D9B44A",
                        0
                ),
                new Flower(
                        "lavender",
                        "Lavender",
                        "Fragrant violet spires grown during unhurried evening review and reflection.",
                        "svg://lavender",
                        "#9F85C7",
                        0
                )
        );

        flowerRepository.saveAll(defaults);
    }
}
