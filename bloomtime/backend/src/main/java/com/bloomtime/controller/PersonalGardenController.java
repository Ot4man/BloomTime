package com.bloomtime.controller;

import com.bloomtime.service.PersonalGardenService;
import com.bloomtime.service.PersonalGardenService.GardenSnapshot;
import com.bloomtime.service.PersonalGardenService.PersonalSummary;
import java.util.List;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/gardens/personal")
public class PersonalGardenController {
    private final PersonalGardenService gardens;

    public PersonalGardenController(PersonalGardenService gardens) {
        this.gardens = gardens;
    }

    @GetMapping("/discover")
    public List<PersonalSummary> discover() {
        return gardens.discover();
    }

    @GetMapping("/{gardenId}")
    public GardenSnapshot visit(@AuthenticationPrincipal Long userId, @PathVariable long gardenId) {
        return gardens.visit(userId, gardenId);
    }

    @GetMapping
    public GardenSnapshot get(@AuthenticationPrincipal Long userId, @RequestParam(defaultValue = "personal-v1") String map) {
        return gardens.read(userId, map);
    }

    @PostMapping("/objects")
    public GardenSnapshot place(@AuthenticationPrincipal Long userId, @RequestParam(defaultValue = "personal-v1") String map,
                                @Valid @RequestBody Placement request) {
        return gardens.place(userId, map, request.revision(), request.itemId(), request.row(), request.col());
    }

    @PatchMapping("/objects/{id}")
    public GardenSnapshot move(@AuthenticationPrincipal Long userId, @PathVariable long id,
                               @RequestParam(defaultValue = "personal-v1") String map,
                               @Valid @RequestBody Move request) {
        return gardens.move(userId, map, request.revision(), id, request.row(), request.col());
    }

    @DeleteMapping("/objects/{id}")
    public GardenSnapshot remove(@AuthenticationPrincipal Long userId, @PathVariable long id,
                                 @RequestParam(defaultValue = "personal-v1") String map,
                                 @RequestParam @PositiveOrZero long revision) {
        return gardens.remove(userId, map, revision, id);
    }

    public record Placement(@NotBlank @Size(max = 40) String itemId, @NotNull @PositiveOrZero Long revision,
                            @NotNull @PositiveOrZero Integer row, @NotNull @PositiveOrZero Integer col) {}

    public record Move(@NotNull @PositiveOrZero Long revision, @NotNull @PositiveOrZero Integer row,
                       @NotNull @PositiveOrZero Integer col) {}
}
